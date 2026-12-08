import test from 'node:test'
import assert from 'node:assert/strict'
import worker from './worker.js'

const ORIGIN = 'https://alma-edu.ru'

function envWith(response) {
  return {
    AI: {
      async run() {
        return { response }
      },
    },
  }
}

function draft(items) {
  return JSON.stringify({ items })
}

function slideDraft(slides) {
  return JSON.stringify({ slides })
}

function post(body, headers = {}) {
  return new Request('https://alma-ai.example.workers.dev/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: ORIGIN,
      'CF-Connecting-IP': `test-${Math.random()}`,
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

async function call(request, env) {
  const response = await worker.fetch(request, env)
  const text = await response.text()
  let data = null

  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }

  return { response, data }
}

test('GET returns a health check', async () => {
  const request = new Request('https://alma-ai.example.workers.dev/')
  const { response, data } = await call(request, {})

  assert.equal(response.status, 200)
  assert.equal(data.ok, true)
  assert.equal(data.backend, 'workers-ai')
  assert.match(data.model, /gpt-oss/)
})

test('OPTIONS returns CORS headers for an allowed origin', async () => {
  const request = new Request('https://alma-ai.example.workers.dev/', {
    method: 'OPTIONS',
    headers: { Origin: ORIGIN },
  })
  const response = await worker.fetch(request, {})

  assert.equal(response.status, 204)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), ORIGIN)
  assert.match(
    response.headers.get('Access-Control-Allow-Methods'),
    /POST/,
  )
})

test('the HTTP domain is allowed while the certificate is pending', async () => {
  const request = new Request('https://alma-ai.example.workers.dev/', {
    method: 'OPTIONS',
    headers: { Origin: 'http://alma-edu.ru' },
  })
  const response = await worker.fetch(request, {})

  assert.equal(response.status, 204)
  assert.equal(
    response.headers.get('Access-Control-Allow-Origin'),
    'http://alma-edu.ru',
  )
})

test('a foreign origin is rejected', async () => {
  const { response, data } = await call(
    post(
      { subject: 'Алгебра', topic: 'Уравнения', count: 5 },
      { Origin: 'https://evil.example' },
    ),
    envWith(draft([])),
  )

  assert.equal(response.status, 403)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null)
  assert.match(data.error, /не имеет доступа/)
})

test('a test draft is normalized and sorted by level', async () => {
  const { response, data } = await call(
    post({
      subject: 'Алгебра',
      grade: '8',
      topic: 'Линейные уравнения',
      count: 2,
      difficulty: 'mixed',
    }),
    envWith(
      draft([
        {
          text: 'Сложное задание',
          options: ['1', '2', '3', '4'],
          correctIndex: 2,
          explanation: 'Потому что.',
          level: 'high',
          check: 'ok',
        },
        {
          text: 'Простое задание',
          options: ['5', '6', '7', '8'],
          correctIndex: '1',
          explanation: 'Проверка.',
          level: 'basic',
          check: 'mismatch',
        },
      ]),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.items.length, 2)
  assert.equal(data.items[0].level, 'basic')
  assert.equal(data.items[0].correctIndex, 1)
  assert.equal(data.items[0].check, 'mismatch')
  assert.equal(data.items[1].level, 'high')
})

test('items with the wrong number of options are dropped', async () => {
  const { response, data } = await call(
    post({ subject: 'Алгебра', topic: 'Корни', count: 5 }),
    envWith(
      draft([
        {
          text: 'Хорошее задание',
          options: ['1', '2', '3', '4'],
          correctIndex: 0,
          level: 'basic',
        },
        {
          text: 'Плохое задание',
          options: ['1', '2', '3'],
          correctIndex: 0,
          level: 'basic',
        },
      ]),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.items.length, 1)
  assert.equal(data.items[0].text, 'Хорошее задание')
})

test('a draft can mix choice and open-answer items', async () => {
  const { response, data } = await call(
    post({
      subject: 'Алгебра',
      grade: '8',
      topic: 'Квадратные корни',
      count: 2,
      difficulty: 'mixed',
    }),
    envWith(
      draft([
        {
          kind: 'choice',
          text: 'Выберите верное равенство',
          options: ['√9 = 3', '√9 = 2', '√9 = 4', '√9 = 5'],
          correctIndex: 0,
          explanation: 'Квадрат трёх равен девяти.',
          level: 'advanced',
          check: 'ok',
        },
        {
          kind: 'open',
          text: 'Вычислите: √16 + √25',
          answer: '9',
          explanation: '√16 = 4, √25 = 5, поэтому 4 + 5 = 9.',
          level: 'basic',
          check: 'ok',
        },
      ]),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.items.length, 2)
  assert.equal(data.items[0].kind, 'open')
  assert.equal(data.items[0].answer, '9')
  assert.equal(data.items[0].options, undefined)
  assert.equal(data.items[1].kind, 'choice')
  assert.equal(data.items[1].correctIndex, 0)
})

test('an open-answer item without an answer is dropped', async () => {
  const { response, data } = await call(
    post({ subject: 'Алгебра', topic: 'Корни', count: 1 }),
    envWith(
      draft([
        {
          kind: 'open',
          text: 'Вычислите: √49',
          answer: '',
          level: 'basic',
        },
      ]),
    ),
  )

  assert.equal(response.status, 502)
  assert.match(data.error, /неизвестном формате/)
})

test('an explanation that contradicts the chosen option is flagged', async () => {
  const { response, data } = await call(
    post({ subject: 'Алгебра', topic: 'Уравнения', count: 2 }),
    envWith(
      draft([
        {
          text: 'Найдите x в уравнении x - 3 = 7',
          options: ['5', '8', '10', '12'],
          correctIndex: 1,
          explanation: 'Подставляем x = 10: 10 - 3 = 7, верно',
          level: 'basic',
        },
        {
          text: 'Решите уравнение 2x + 5 = 11',
          options: ['2', '3', '4', '5'],
          correctIndex: 1,
          explanation: 'Подставляем x = 3: 2·3 + 5 = 11, верно',
          level: 'basic',
        },
      ]),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.items[0].correctIndex, 2)
  assert.equal(data.items[0].check, 'mismatch')
  assert.equal(data.items[1].check, 'ok')
})

test('an item that admits there is no valid option is dropped', async () => {
  const { response, data } = await call(
    post({ subject: 'Алгебра', topic: 'Уравнения', count: 2 }),
    envWith(
      draft([
        {
          text: 'Решите уравнение 2x + 3 = 5x - 2',
          options: ['1', '2', '3', '4'],
          correctIndex: 0,
          explanation: 'x = 5/3 не является вариантом, правильный ответ не подходит.',
          level: 'basic',
        },
        {
          text: 'Решите уравнение 2x + 5 = 11',
          options: ['2', '3', '4', '5'],
          correctIndex: 1,
          explanation: 'Подставляем x = 3: 2·3 + 5 = 11, верно',
          level: 'basic',
        },
      ]),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.items.length, 1)
  assert.equal(data.items[0].text, 'Решите уравнение 2x + 5 = 11')
})

test('a draft with no valid items returns 502', async () => {
  const { response, data } = await call(
    post({ subject: 'Алгебра', topic: 'Корни', count: 5 }),
    envWith(draft([{ text: 'Битая задача', options: ['1'], correctIndex: 9 }])),
  )

  assert.equal(response.status, 502)
  assert.match(data.error, /неизвестном формате/)
})

test('a presentation draft is normalized', async () => {
  const { response, data } = await call(
    post({
      kind: 'presentation',
      subject: 'Алгебра',
      grade: '8',
      topic: 'Квадратные корни',
      count: 2,
    }),
    envWith(
      slideDraft([
        { title: 'Квадратные корни', bullets: [], note: 'Титул.' },
        {
          title: 'Свойства',
          bullets: ['Первое', 'Второе', ''],
          note: 'Объяснение.',
        },
      ]),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.slides.length, 2)
  assert.deepEqual(data.slides[1].bullets, ['Первое', 'Второе'])
})

test('missing subject returns 400', async () => {
  const { response, data } = await call(
    post({ subject: '', topic: '' }),
    envWith(draft([])),
  )

  assert.equal(response.status, 400)
  assert.match(data.error, /предмет/)
})

test('invalid JSON returns 400', async () => {
  const { response, data } = await call(post('{not json'), envWith(draft([])))

  assert.equal(response.status, 400)
  assert.match(data.error, /Некорректный JSON/)
})

test('a non-POST method returns 405', async () => {
  const request = new Request('https://alma-ai.example.workers.dev/', {
    method: 'PUT',
    headers: { Origin: ORIGIN },
  })
  const { response, data } = await call(request, {})

  assert.equal(response.status, 405)
  assert.match(data.error, /POST/)
})

test('markdown fences and prose around JSON are tolerated', async () => {
  const fenced = [
    'Вот результат:',
    '```json',
    draft([
      {
        text: 'Задание',
        options: ['1', '2', '3', '4'],
        correctIndex: 0,
        level: 'basic',
      },
    ]),
    '```',
  ].join('\n')

  const { response, data } = await call(
    post({ subject: 'Физика', topic: 'Скорость', count: 1 }),
    envWith(fenced),
  )

  assert.equal(response.status, 200)
  assert.equal(data.items.length, 1)
})

test('a malformed first response is retried once', async () => {
  let calls = 0
  const env = {
    AI: {
      async run() {
        calls += 1

        if (calls === 1) {
          return { response: 'Извините, не могу ответить.' }
        }

        return {
          response: draft([
            {
              text: 'Задание',
              options: ['1', '2', '3', '4'],
              correctIndex: 0,
              level: 'basic',
            },
          ]),
        }
      },
    },
  }

  const { response, data } = await call(
    post({ subject: 'Алгебра', topic: 'Корни', count: 1 }),
    env,
  )

  assert.equal(response.status, 200)
  assert.equal(calls, 2)
  assert.equal(data.items.length, 1)
})

test('the optional OpenRouter path is used when a key is set', async () => {
  const originalFetch = globalThis.fetch
  let calledUrl = ''

  globalThis.fetch = async (url) => {
    calledUrl = String(url)
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: draft([
                {
                  text: 'Задание из OpenRouter',
                  options: ['1', '2', '3', '4'],
                  correctIndex: 3,
                  level: 'advanced',
                },
              ]),
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }

  try {
    const { response, data } = await call(
      post({ subject: 'Алгебра', topic: 'Прогрессия', count: 1 }),
      {
        OPENROUTER_API_KEY: 'test-key',
        OPENROUTER_MODEL: 'test/model',
      },
    )

    assert.equal(response.status, 200)
    assert.equal(data.items[0].text, 'Задание из OpenRouter')
    assert.match(calledUrl, /openrouter\.ai/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('an exam check returns results for a valid answer set', async () => {
  const { response, data } = await call(
    post({
      kind: 'check',
      subject: 'Русский язык',
      grade: '9',
      tasks: [
        {
          kind: 'choice',
          text: 'Выберите слово, в котором ударение падает на первый слог.',
          options: ['торты', 'звонит', 'договор', 'красивее'],
          correctIndex: 0,
          level: 'basic',
        },
        {
          kind: 'open',
          text: 'Запишите проверочное слово к слову «вода».',
          answer: 'воды',
          level: 'basic',
        },
      ],
      answers: [
        { taskIndex: 0, value: 0 },
        { taskIndex: 1, value: 'Воды' },
      ],
    }),
    envWith(
      JSON.stringify({
        results: [
          {
            taskIndex: 0,
            ok: true,
            earned: 1,
            maxPoints: 1,
            correctAnswer: 'торты',
            explanation: 'Ударение на первый слог — то́рты.',
            feedback: 'Отлично.',
          },
          {
            taskIndex: 1,
            ok: true,
            earned: 1,
            maxPoints: 1,
            correctAnswer: 'воды',
            explanation: 'Проверяемая гласная — во́ды.',
            feedback: 'Отлично.',
          },
        ],
        totalEarned: 2,
        maxPoints: 2,
      }),
    ),
  )
  assert.equal(response.status, 200)
  assert.equal(data.results.length, 2)
  assert.equal(data.results[0].ok, true)
  assert.equal(data.totalEarned, 2)
  assert.equal(data.maxPoints, 2)
})

test('an exam check without tasks returns 400', async () => {
  const { response, data } = await call(
    post({ kind: 'check', subject: 'Русский язык', grade: '9', tasks: [] }),
    envWith(JSON.stringify({ results: [] })),
  )

  assert.equal(response.status, 400)
  assert.match(data.error, /список заданий/)
})

test('a course is parsed from the model response', async () => {
  const { response, data } = await call(
    post({
      kind: 'course',
      subject: 'Русский язык',
      errors: [
        {
          taskIndex: 0,
          taskText: 'Выберите слово, в котором ударение падает на первый слог.',
          ok: false,
          earned: 0,
          maxPoints: 1,
          feedback: 'Ударение расставлено неверно.',
        },
      ],
    }),
    envWith(
      JSON.stringify({
        lessons: [
          {
            id: 'lesson-1',
            title: 'Ударение в словах',
            goal: 'Понять, где ставится ударение.',
            content: 'Теория простыми словами.',
            tasks: ['Тренировочное задание.'],
          },
        ],
      }),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.lessons.length, 1)
  assert.equal(data.lessons[0].title, 'Ударение в словах')
})

test('a course without errors returns 400', async () => {
  const { response, data } = await call(
    post({ kind: 'course', subject: 'Русский язык', errors: [] }),
    envWith(JSON.stringify({ lessons: [] })),
  )

  assert.equal(response.status, 400)
  assert.match(data.error, /список ошибок/)
})

test('a grade request is scored by official criteria', async () => {
  const { response, data } = await call(
    post({
      kind: 'grade',
      subject: 'Русский язык',
      grade: '9',
      taskTitle: 'Сочинение 13.3',
      assignment: 'Что такое человечность?',
      criteria: [
        { id: 'СК1', title: 'Толкование', maxScore: 2 },
        { id: 'СК2', title: 'Обоснование', maxScore: 3 },
      ],
      text: 'Человечность — это умение сопереживать. (текст работы)',
    }),
    envWith(
      JSON.stringify({
        criteria: [
          { id: 'СК1', score: 2, comment: 'Толкование дано верно.' },
          { id: 'СК2', score: 4, comment: 'Модель завысила лимит.' },
        ],
      }),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.criteria.length, 2)
  assert.equal(data.criteria[0].score, 2)
  // Балл сверх maxScore обрезается по официальному лимиту.
  assert.equal(data.criteria[1].score, 3)
})

test('a criterion the model stayed silent about is flagged for the teacher', async () => {
  const { response, data } = await call(
    post({
      kind: 'grade',
      subject: 'Русский язык',
      grade: '9',
      criteria: [
        { id: 'СК1', title: 'Толкование', maxScore: 2 },
        { id: 'СК2', title: 'Обоснование', maxScore: 3 },
      ],
      text: 'Текст работы.',
    }),
    envWith(
      JSON.stringify({
        criteria: [{ id: 'СК1', score: 1, comment: 'Частично.' }],
      }),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.criteria[1].score, 0)
  assert.match(data.criteria[1].comment, /не оценён/)
})

test('a grade request without criteria or text returns 400', async () => {
  const withoutCriteria = await call(
    post({ kind: 'grade', subject: 'Русский язык', text: 'Текст.' }),
    envWith(JSON.stringify({ criteria: [] })),
  )

  assert.equal(withoutCriteria.response.status, 400)
  assert.match(withoutCriteria.data.error, /список критериев/)

  const withoutText = await call(
    post({
      kind: 'grade',
      subject: 'Русский язык',
      criteria: [{ id: 'СК1', maxScore: 2 }],
      text: '',
    }),
    envWith(JSON.stringify({ criteria: [] })),
  )

  assert.equal(withoutText.response.status, 400)
  assert.match(withoutText.data.error, /текст работы/)
})

test('a literacy request lists quoted errors and drops duplicates', async () => {
  const { response, data } = await call(
    post({
      kind: 'literacy',
      subject: 'Русский язык',
      grade: '9',
      works: [{ id: 'work-1', title: 'Изложение', text: 'Он различять звуки не умел.' }],
    }),
    envWith(
      JSON.stringify({
        errors: [
          {
            workId: 'work-1',
            type: 'орфография',
            original: 'различять',
            correction: 'различать',
            comment: 'Безударная гласная в корне.',
          },
          {
            workId: 'work-1',
            type: 'орфография',
            original: 'Различять',
            correction: 'различать',
          },
          { workId: 'work-9', type: 'грамматика', original: 'у него' },
          { workId: 'work-1', type: 'пунктуация', original: '' },
        ],
      }),
    ),
  )

  assert.equal(response.status, 200)
  // Дубликат, чужой workId и запись без цитаты отброшены.
  assert.equal(data.errors.length, 1)
  assert.equal(data.errors[0].correction, 'различать')
  assert.equal(data.errors[0].comment, 'Безударная гласная в корне.')
})

test('a literacy request without works returns 400', async () => {
  const { response, data } = await call(
    post({ kind: 'literacy', subject: 'Русский язык', works: [] }),
    envWith(JSON.stringify({ errors: [] })),
  )

  assert.equal(response.status, 400)
  assert.match(data.error, /список работ/)
})

test('a lesson request returns theory and practice with a key', async () => {
  const { response, data } = await call(
    post({
      kind: 'lesson',
      subject: 'Русский язык',
      grade: '9',
      skillTitle: 'Различай -тся и -ться в глаголах',
      skillDescription: 'Задай вопрос к глаголу.',
    }),
    envWith(
      JSON.stringify({
        lesson: {
          title: 'Тся и ться',
          goal: 'Писать глаголы правильно.',
          content: 'Задай вопрос: что делает? — пишется тся.',
          example: 'Учится (что делает?) — без мягкого знака.',
        },
        items: [
          {
            kind: 'open',
            text: 'Выберите верную форму: он готов(тся/ться).',
            answer: 'готовится',
            explanation: 'Что делает? — готовится.',
            level: 'basic',
          },
        ],
      }),
    ),
  )

  assert.equal(response.status, 200)
  assert.equal(data.lesson.title, 'Тся и ться')
  assert.equal(data.items.length, 1)
  assert.equal(data.items[0].answer, 'готовится')
})

test('a lesson without theory returns 502', async () => {
  const { response, data } = await call(
    post({ kind: 'lesson', subject: 'Русский язык', skillTitle: 'Умение' }),
    envWith(JSON.stringify({ lesson: {}, items: [] })),
  )

  assert.equal(response.status, 502)
  assert.match(data.error, /урок в неизвестном формате/)
})

test('bodies over 120000 bytes are rejected', async () => {
  const { response, data } = await call(post('x'.repeat(121000)), envWith(''))

  assert.equal(response.status, 413)
  assert.match(data.error, /большой/)
})

test('gpt-oss falls back to the fast Llama when it fails', async () => {
  const models = []
  const env = {
    AI: {
      async run(model) {
        models.push(model)

        if (/gpt-oss/i.test(model)) {
          // Пустой ответ gpt-oss должен спровоцировать запасную модель.
          return { response: '   ' }
        }

        return {
          response: draft([
            {
              text: 'Задание от запасной модели',
              options: ['1', '2', '3', '4'],
              correctIndex: 0,
              level: 'basic',
            },
          ]),
        }
      },
    },
  }

  const { response, data } = await call(
    post({ subject: 'Алгебра', topic: 'Корни', count: 1 }),
    env,
  )

  assert.equal(response.status, 200)
  assert.equal(data.items[0].text, 'Задание от запасной модели')
  assert.match(models[0], /gpt-oss/)
  assert.match(models[1], /llama-3\.3-70b/)
})
