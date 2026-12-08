// Прогресс ученика по пробникам. Без авторизации и без аккаунтов:
// ключ — имя ученика (случайный ник при первом визите) и id пробника.

const STORAGE_KEY = 'alma-exam-progress'

const DEFAULT_STUDENT_KEY = 'anonymous'

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}
  } catch {
    return {}
  }
}

function writeAll(all) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    // Приватный режим браузера может запрещать localStorage —
    // тогда прогресс просто не сохраняется, флоу работает как обычно.
  }
}

export function getStudentKey(name) {
  const key = String(name || '').trim().toLowerCase()
  return key || DEFAULT_STUDENT_KEY
}

export function loadAttempt(studentKey, examId) {
  const all = readAll()
  const student = all[studentKey] || {}
  const attempt = student[examId] || null

  if (!attempt) return null

  const answers = attempt.answers || {}

  if (Object.keys(answers).length === 0) return null

  return {
    answers,
    updatedAt: attempt.updatedAt || null,
  }
}

export function saveAttempt(studentKey, examId, answers) {
  const all = readAll()
  const student = all[studentKey] || {}
  const previous = student[examId] || {}

  student[examId] = {
    answers,
    updatedAt: new Date().toISOString(),
  }

  all[studentKey] = student
  writeAll(all)

  return {
    saved: true,
    updatedAt: student[examId].updatedAt,
    hadPrevious: Boolean(previous.answers && Object.keys(previous.answers).length > 0),
  }
}

export function clearAttempt(studentKey, examId) {
  const all = readAll()
  const student = all[studentKey] || {}
  delete student[examId]
  all[studentKey] = student
  writeAll(all)
}
