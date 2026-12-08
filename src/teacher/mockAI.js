import { LEVELS } from './buildTest'
import { makeRng } from './rng'
import { numericAnswer } from './topics/helpers'

// Демонстрационный набор. Включается только переменной окружения
// VITE_AI_MOCK=1 при локальной разработке — в обычной сборке не работает.
// Нужен, чтобы проверять интерфейс без сервера и без ключа.

function withOptions(rng, correct, distractors) {
  const options = rng.shuffle([correct, ...distractors])
  return { options, correctIndex: options.indexOf(correct) }
}

function algebraPool(rng) {
  const items = []
  const levels = ['basic', 'basic', 'basic', 'advanced', 'advanced', 'high']

  for (let index = 0; index < 24; index += 1) {
    const level = levels[index % levels.length]
    const kind = index % 3

    if (kind === 0) {
      const a = rng.pick([2, 3, 4, 5])
      const x = rng.int(2, 9)
      const b = rng.int(1, 15)
      const c = a * x + b
      const answer = numericAnswer(x, '')

      items.push({
        level,
        text: `Решите уравнение: ${a}x + ${b} = ${c}.`,
        ...withOptions(rng, answer.correct, answer.distractors),
        explanation: `Перенесём ${b} вправо: ${a}x = ${c - b}. Разделим на ${a}: x = ${x}.`,
      })
      continue
    }

    if (kind === 1) {
      const percent = rng.pick([5, 10, 15, 20, 25])
      const base = rng.pick([80, 120, 200, 240, 300, 400])
      const value = (base * percent) / 100
      const answer = numericAnswer(value, '')

      items.push({
        level,
        text: `Найдите ${percent}% от числа ${base}.`,
        ...withOptions(rng, answer.correct, answer.distractors),
        explanation: `${percent}% — это ${percent} : 100. Значит, ${base} · ${percent} : 100 = ${value}.`,
      })
      continue
    }

    const a = rng.pick([2, 3, 4])
    const b = rng.pick([5, 6, 7])

    items.push({
      level,
      kind: 'open',
      text: `Приведите подобные слагаемые: ${a}x + ${b}x.`,
      answer: `${a + b}x`,
      explanation: `Коэффициенты складываются: ${a} + ${b} = ${a + b}, поэтому получается ${a + b}x.`,
    })
  }

  return items
}

const RUSSIAN = [
  {
    level: 'basic',
    text: 'Выберите слово, в котором ударение падает на первый слог.',
    options: ['торты', 'звонит', 'договор', 'красивее'],
    correctIndex: 0,
    explanation:
      'Правильно: то́рты. В словах звони́т, догово́р и краси́вее ударение падает не на первый слог.',
  },
  {
    level: 'basic',
    text: 'Укажите слово с проверяемой безударной гласной в корне.',
    options: ['вода', 'собака', 'корова', 'молоко'],
    correctIndex: 0,
    explanation:
      'В слове «вода» гласную можно проверить: во́ды. Остальные слова — с непроверяемыми гласными.',
  },
  {
    level: 'basic',
    kind: 'open',
    text: 'Запишите проверочное слово к слову «вода».',
    answer: 'воды',
    explanation:
      'Безударную гласную в корне проверяют ударением: во́ды, поэтому пишется «вода».',
  },
  {
    level: 'basic',
    text: 'В каком слове пишется разделительный твёрдый знак?',
    options: ['объявление', 'обезьяна', 'вьюга', 'семья'],
    correctIndex: 0,
    explanation:
      'Твёрдый знак пишется после приставки перед буквами е, ё, ю, я: объявление. В остальных словах — разделительный мягкий знак внутри корня.',
  },
  {
    level: 'advanced',
    text: 'В каком ряду во всех словах пишется удвоенная согласная «н»?',
    options: [
      'стеклянный, деревянный',
      'ветреный, серебряный',
      'кожаный, юный',
      'гусиный, оловянный',
    ],
    correctIndex: 0,
    explanation:
      'Стеклянный и деревянный — исключения с «нн». В остальных рядах есть слова с одной «н».',
  },
  {
    level: 'advanced',
    text: 'В каком предложении между подлежащим и сказуемым нужно поставить тире?',
    options: [
      'Москва — столица России.',
      'На улице тепло.',
      'Он пришёл домой поздно.',
      'Мы любим читать книги.',
    ],
    correctIndex: 0,
    explanation:
      'Подлежащее и сказуемое выражены существительными в именительном падеже — между ними ставится тире.',
  },
  {
    level: 'high',
    text: 'Укажите словосочетание со связью «согласование».',
    options: [
      'зелёная трава',
      'читать книгу',
      'очень быстро',
      'выйти из дома',
    ],
    correctIndex: 0,
    explanation:
      'При согласовании зависимое слово принимает форму главного: зелёная трава (род, число, падеж совпадают). Остальные примеры — управление и примыкание.',
  },
]

function finalize(items, count) {
  const prepared = items.slice(0, count).map((item) => ({
    ...item,
    points: LEVELS[item.level].points,
    needsCheck: false,
  }))

  const warnings = [
    'Демонстрационный режим без ИИ: показаны заранее заготовленные задания.',
  ]

  if (prepared.length < count) {
    warnings.push(
      `В демо-режиме доступно только ${prepared.length} заданий из ${count}.`,
    )
  }

  return { items: prepared, warnings }
}

export function mockDraft({ subject, count }) {
  const rng = makeRng(Math.floor(Math.random() * 1000000) + 1)

  if (subject === 'Русский язык') return finalize(RUSSIAN, count)

  return finalize(algebraPool(rng), count)
}

function normalizeAnswer(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[«»"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function isAnswerOk(task, value) {
  if (task.kind === 'choice') {
    return Number(value) === task.correctIndex
  }

  const given = normalizeAnswer(value)
  const expected = normalizeAnswer(task.answer)

  if (!given) return false
  if (given === expected) return true

  const sortWords = (text) => text.split(' ').filter(Boolean).sort().join(' ')
  return sortWords(given) === sortWords(expected)
}

export function mockCheckExamAnswers({ tasks = [], answers = [] }) {
  const results = tasks.map((task, taskIndex) => {
    const answer = answers.find((item) => item.taskIndex === taskIndex) || {}
    const ok = isAnswerOk(task, answer.value)
    const maxPoints = task.maxPoints || task.points || 1

    return {
      taskIndex,
      kind: task.kind,
      ok,
      earned: ok ? maxPoints : 0,
      maxPoints,
      correctAnswer:
        task.kind === 'choice' ? task.options?.[task.correctIndex] : task.answer,
      explanation:
        task.kind === 'choice'
          ? ok
            ? 'Верный ответ: задание засчитано.'
            : 'Задание решено неверно: выбранный вариант не подходит к условию.'
          : task.explanation || 'Проверка ответа.',
      feedback: ok
        ? 'Отлично — ответ верный.'
        : task.feedback || 'Перечитайте задание и попробуйте ещё раз.',
    }
  })

  const totalEarned = results.reduce((sum, item) => sum + item.earned, 0)
  const maxPoints = results.reduce((sum, item) => sum + item.maxPoints, 0)

  return { results, totalEarned, maxPoints }
}

export function mockGenerateCourse({ subject = 'предмет', errors = [] }) {
  const failed = errors.filter((error) => !error?.ok)

  const lessons = [
    {
      id: 'lesson-1',
      title: 'Правило и его границы',
      goal: 'Освоить базовое правило, которое проверял первый пробник.',
      content: `Повторяем основу по теме из предмета «${subject}». Внимательно читаем условие и выписываем правило.`,
      tasks: ['Решите два тренировочных задания по этой теме самостоятельно.'],
    },
    {
      id: 'lesson-2',
      title: 'Типичные ошибки',
      goal: 'Избежать самых частых ошибок, которые заметил ИИ.',
      content: 'Разбираем типичные ошибки: где ученики чаще всего сбиваются, и как проверять себя до отправки ответа.',
      tasks: ['Потренируйтесь в формате пробника ещё раз после урока.'],
    },
  ]

  if (failed.length > 0) {
    lessons.push({
      id: 'lesson-3',
      title: 'Индивидуальный разбор',
      goal: 'Закрепить именно ту тему, где был пробел.',
      content: `Подробно разбираем первое неверное задание: ${failed[0].taskText || 'предметная тема'}.`,
      tasks: ['Составьте свой пример и проверьте его по правилу.'],
    })
  }

  return { lessons }
}

// ---------- Демонстрационные проверки письменных работ ----------

// Правдоподобная заглушка проверки по критериям: первый критерий оценён
// полностью, дальше балл убывает — так выглядит настоящий разбор.
export function mockGradeEssay({ criteria = [] } = {}) {
  const graded = criteria.map((criterion, index) => {
    const maxScore = criterion.maxScore || 1
    const score = index === 0 ? maxScore : Math.max(0, maxScore - (index % 2))

    return {
      id: criterion.id,
      score,
      maxScore,
      comment:
        'Демонстрационный режим без ИИ: балл выставлен по шаблону, проверьте работу сами.',
    }
  })

  return {
    criteria: graded,
    totalEarned: graded.reduce((sum, item) => sum + item.score, 0),
  }
}

// Типовые ошибки для демо-проверки грамотности. Цитата подставляется,
// только если она действительно встречается в тексте работы.
const DEMO_ERRORS = [
  {
    marker: 'различять',
    type: 'орфография',
    original: 'различять',
    correction: 'различать',
    comment: 'Безударная гласная в корне: проверочное слово — «различие».',
  },
  {
    marker: 'способствует развитию речи',
    type: 'речь',
    original: 'способствует развитию речи',
    correction: 'способствует развитию речи',
  },
]

export function mockGradeLiteracy({ works = [] } = {}) {
  const errors = []

  works.forEach((work) => {
    const text = String(work?.text ?? '')
    const found = DEMO_ERRORS.filter(
      (error) => error.marker && text.includes(error.marker),
    )

    if (found.length > 0) {
      found.forEach((error) => {
        errors.push({
          workId: work.id,
          type: error.type,
          original: error.original,
          correction: error.correction,
          comment: `Демонстрационный режим без ИИ. ${error.comment}`.trim(),
        })
      })
      return
    }

    // Демо-запись, чтобы показать формат разбора даже на «чистой» работе.
    const quote = text.split(/\s+/).slice(0, 4).join(' ')

    if (quote) {
      errors.push({
        workId: work.id,
        type: 'речь',
        original: quote,
        correction: quote,
        comment:
          'Демонстрационный режим без ИИ: запись показывает формат разбора, ошибки в цитате нет.',
      })
    }
  })

  return { errors }
}

// Демонстрационный урок: теория — общий шаблон, практика — задания
// из демо-пробника (они проверяются по ключу, как настоящие).
export function mockGenerateLesson({ skillTitle = 'Умение', skillDescription = '' } = {}) {
  const lesson = {
    title: skillTitle,
    goal: `Разобраться, как выполнять задания на умение «${skillTitle}».`,
    content: `Демонстрационный режим без ИИ. Повторим правило для умения «${skillTitle}»${skillDescription ? ` (${skillDescription})` : ''}: читаем задание внимательно, применяем правило по шагам и проверяем себя по ключу.`,
    example: 'Разбор образца: читаем условие, применяем правило, сверяемся с ключом.',
  }

  const practice = finalize(RUSSIAN, 3)

  return { lesson, items: practice.items, warnings: practice.warnings }
}

// Демонстрационная презентация: структура настоящая, содержание —
// шаблонное. Нужна, чтобы проверить редактор и сборку .pptx без сервера.
export function mockPresentation({ topic, count }) {
  const cleanTopic = topic.trim() || 'Тема урока'

  const slides = [
    {
      title: cleanTopic,
      bullets: [],
      note: 'Титульный слайд: тема и класс. Здесь учитель представляет тему.',
    },
    {
      title: 'План занятия',
      bullets: [
        'Вспомним, что уже известно по теме',
        'Разберём ключевое понятие',
        'Решим пример вместе',
        'Проверим себя самостоятельно',
      ],
      note: 'План помогает ученикам видеть структуру урока.',
    },
    {
      title: 'Ключевые вопросы',
      bullets: [
        `Что означает «${cleanTopic}»?`,
        'Где это встречается в жизни?',
        'Какое правило помогает решать задачи?',
      ],
      note: 'Вопросы запускают обсуждение до объяснения.',
    },
    {
      title: 'Разбор примера',
      bullets: [
        'Записываем условие и известные данные',
        'Определяем, что нужно найти',
        'Применяем правило по шагам',
        'Проверяем результат',
      ],
      note: 'Показываем образец рассуждения, а не только ответ.',
    },
    {
      title: 'Типичные ошибки',
      bullets: [
        'Пропущено условие задачи',
        'Неверный порядок действий',
        'Ответ записан без проверки',
      ],
      note: 'Ошибки стоит разобрать до самостоятельной работы.',
    },
    {
      title: 'Проверь себя',
      bullets: [
        'Сформулируйте правило своими словами',
        'Приведите свой пример',
        'Объясните решение соседу по парте',
      ],
      note: 'Три вопроса на понимание, а не на заучивание.',
    },
    {
      title: 'Работа в парах',
      bullets: [
        'Составьте задание по теме',
        'Обменяйтесь заданиями с соседом',
        'Проверьте решение друг друга',
      ],
      note: 'Взаимная проверка закрепляет материал.',
    },
    {
      title: 'Итоги',
      bullets: [
        'Главное понятие урока',
        'Правило, которое применяли',
        'Что осталось непонятным',
      ],
      note: 'Короткая рефлексия в конце урока.',
    },
    {
      title: 'Домашнее задание',
      bullets: [
        'Повторить конспект',
        'Выполнить упражнение по теме',
        'Подготовить вопрос к следующему уроку',
      ],
      note: 'Задание должно быть посильным и конкретным.',
    },
    {
      title: 'Вопросы и обсуждение',
      bullets: ['Что было самым сложным?', 'Где пригодится эта тема?'],
      note: 'Финальный слайд для вопросов.',
    },
  ]

  const prepared = slides.slice(0, count)
  const warnings = [
    'Демонстрационный режим без ИИ: структура настоящая, содержание шаблонное.',
  ]

  if (prepared.length < count) {
    warnings.push(
      `В демо-режиме доступно только ${prepared.length} слайдов из ${count}.`,
    )
  }

  return { slides: prepared, warnings }
}
