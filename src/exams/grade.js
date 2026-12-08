// Локальная проверка заданий пробников.
//
// Объективные задания (выбор номеров, соответствие, слово, число, вариант)
// проверяются прямо в браузере по ключу из варианта — мгновенно и без
// обращений к ИИ. Развёрнутые работы (изложение, сочинение) и открытые
// задания банка Alma проверяет ИИ: для них нужен отдельный запрос.

export const LOCAL_KINDS = ['choice', 'digits', 'matching', 'word', 'number']

export function isLocalTask(task) {
  return LOCAL_KINDS.includes(task?.kind)
}

// У задания «открытый ответ» есть эталон — проверяем его в браузере,
// как и остальные объективные задания. Без эталона (развёрнутая работа
// в свободной форме) остаётся только проверка через ИИ.
function hasAnswerKey(task) {
  const answer = task?.answer
  if (Array.isArray(answer)) {
    return answer.some((item) => String(item ?? '').trim().length > 0)
  }
  return String(answer ?? '').trim().length > 0
}

export function needsAiCheck(task) {
  if (task?.kind === 'essay') return true
  if (task?.kind === 'open') return !hasAnswerKey(task)
  return false
}

export function countWords(text) {
  const value = String(text || '').trim()
  if (!value) return 0
  return value.split(/\s+/).length
}

// Ответ на развёрнутое задание: строка или объект { choiceId, text }
// (задания ОГЭ с выбором темы сочинения).
export function essayText(value) {
  if (value && typeof value === 'object') return String(value.text || '')
  return String(value || '')
}

export function essayChoice(value) {
  if (value && typeof value === 'object') return String(value.choiceId || '')
  return ''
}

// Сравнение слов без учёта регистра, ё и знаков препинания:
// «безымянная река» и «безымяннаярека» — одинаковый ответ.
function normalizeWord(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^0-9a-zа-я]/g, '')
}

// Для заданий «номера вариантов» порядок записи не важен.
function normalizeDigitSet(value) {
  const digits = Array.isArray(value)
    ? value.map(Number)
    : (String(value ?? '').match(/\d+/g) || []).map(Number)

  return [...new Set(digits.filter(Number.isFinite))].sort((a, b) => a - b).join('')
}

// Для соответствий порядок важен: каждый символ — позиция второго столбца.
function normalizeSequence(value) {
  if (Array.isArray(value)) return value.join('')
  return String(value ?? '').replace(/\D/g, '')
}

function taskPoints(task) {
  return Number(task?.points || task?.maxPoints) || 1
}

export { taskPoints }

export function correctAnswerLabel(task) {
  switch (task?.kind) {
    case 'choice':
      return task.options?.[task.correctIndex] ?? ''
    case 'digits':
      return (task.answer || []).join(', ')
    case 'matching':
      return String(task.answer || '')
    case 'word':
      return (task.answer || []).join(' или ')
    case 'number':
      return String(task.answer ?? '')
    case 'open':
    case 'essay':
      return Array.isArray(task.answer) ? task.answer.join(' или ') : String(task.answer || '')
    default:
      return ''
  }
}

function verdict(task, ok, maxPoints, extra = {}) {
  return {
    kind: task.kind,
    ok,
    earned: ok ? maxPoints : 0,
    maxPoints,
    correctAnswer: correctAnswerLabel(task),
    explanation: task.explanation || '',
    feedback: ok ? '' : 'Перечитайте условие, сравните ответ с эталоном и попробуйте ещё раз.',
    ...extra,
  }
}

// Проверка одного объективного задания по ключу варианта.
export function gradeTask(task, value) {
  const maxPoints = taskPoints(task)

  switch (task?.kind) {
    case 'choice': {
      const ok = Number(value) === Number(task.correctIndex)
      return verdict(task, ok, maxPoints)
    }

    case 'digits': {
      const ok =
        normalizeDigitSet(value).length > 0 &&
        normalizeDigitSet(value) === normalizeDigitSet(task.answer)
      return verdict(task, ok, maxPoints)
    }

    case 'matching': {
      const given = normalizeSequence(value)
      const expected = normalizeSequence(task.answer)
      const ok = given.length === expected.length && given === expected
      return verdict(task, ok, maxPoints)
    }

    case 'word': {
      const given = normalizeWord(value)
      const ok =
        given.length > 0 &&
        (task.answer || []).some((answer) => normalizeWord(answer) === given)
      return verdict(task, ok, maxPoints)
    }

    case 'number': {
      const given = Number.parseFloat(String(value ?? '').replace(',', '.'))
      const ok = Number.isFinite(given) && Math.abs(given - Number(task.answer)) < 1e-9
      return verdict(task, ok, maxPoints)
    }

    case 'open': {
      const keys = Array.isArray(task.answer) ? task.answer : [task.answer]
      const given = normalizeWord(value)
      const ok =
        given.length > 0 &&
        keys.some((answer) => normalizeWord(answer) === given)
      return verdict(task, ok, maxPoints)
    }

    default:
      return verdict(task, false, maxPoints)
  }
}

// Проверка заполненности перед отправкой. Возвращает текст ошибки или ''.
export function validateAnswer(task, value) {
  switch (task?.kind) {
    case 'choice':
      return value === undefined || value === null ? 'Выберите вариант ответа.' : ''

    case 'digits':
      return Array.isArray(value) && value.length > 0
        ? ''
        : 'Отметьте хотя бы один номер варианта.'

    case 'matching':
      return (
        Array.isArray(value) &&
        value.length === (task.left?.length || 0) &&
        value.every((item) => Number.isInteger(item) && item > 0)
      )
        ? ''
        : 'Подберите соответствия для всех позиций первого столбца.'

    case 'word':
    case 'number':
    case 'open':
      return String(value ?? '').trim().length > 0 ? '' : 'Запишите ответ.'

    case 'essay': {
      if (task.choices && !essayChoice(value)) {
        return 'Выберите тему работы.'
      }

      const text = essayText(value).trim()
      if (!text) return 'Напишите работу.'

      const minWords = Number(task.minWords) || 0
      const words = countWords(text)

      if (minWords && words < minWords) {
        return `В работе должно быть не менее ${minWords} слов — сейчас ${words}.`
      }

      return ''
    }

    default:
      return ''
  }
}

export function isAnswered(task, value) {
  return validateAnswer(task, value) === ''
}
