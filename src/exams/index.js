// Реестр пробников раздела «Подготовка к экзаменам».
//
// Здесь собираются два источника:
//   1. Полные варианты из папки variants — официальные демоверсии ФИПИ
//      с ключами, критериями и проверкой объективной части в браузере.
//   2. Мини-демо из examBank.js — короткий набор заданий банка Alma,
//      письменная часть которого проверяется ИИ.
//
// Все пробники приводятся к одному виду: у задания всегда есть points,
// у пробника — subjectTitle, exam (OGE | EGE) и grade, чтобы страница
// пробника не знала о различиях между источниками.

import oge2027 from './variants/russian-oge-2027'
import ege2027 from './variants/russian-ege-2027'
import {
  EXAM_SUBJECTS,
  EXAM_TYPES,
  EXAMS as MINI_DEMOS,
  getExamSourceLabel as getMiniDemoSourceLabel,
} from './examBank'

export { EXAM_SUBJECTS, EXAM_TYPES }

// Баллы задания: у вариантов это points, а у письменных работ — maxPoints.
export function taskPoints(task) {
  return Number(task?.points || task?.maxPoints) || 1
}

export function examMaxPoints(exam) {
  return exam.tasks.reduce((sum, task) => sum + taskPoints(task), 0)
}

function subjectTitleOf(subjectId) {
  return EXAM_SUBJECTS.find((subject) => subject.id === subjectId)?.title || ''
}

function normalizeVariant(variant) {
  const subjectTitle = subjectTitleOf(variant.subjectId)

  return {
    ...variant,
    exam: variant.examType,
    subjectTitle,
    grade: variant.examType === 'OGE' ? '9' : '11',
    demo: true,
    tasks: variant.tasks.map((task) => ({ ...task, points: taskPoints(task) })),
  }
}

export const EXAMS = [
  normalizeVariant(oge2027),
  normalizeVariant(ege2027),
  ...MINI_DEMOS,
]

export function getExamById(id) {
  return EXAMS.find((exam) => exam.id === id) || null
}

export function getExamsBySubjectId(subjectId) {
  return EXAMS.filter((exam) => exam.subjectId === subjectId)
}

export function getSubjectById(id) {
  return EXAM_SUBJECTS.find((subject) => subject.id === id) || null
}

export function getExamSourceLabel(exam) {
  if (exam?.source?.type === 'fipi-demo') return exam.source.label
  return getMiniDemoSourceLabel(exam)
}

// Задание для показа в списке и в шапке пробника: текст или инструкция.
export function taskSummary(task) {
  return task.text || task.intro || task.title || ''
}
