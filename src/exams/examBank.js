// Банк пробников для раздела «Подготовка к экзаменам» Alma.
//
// Формат заданий — как в остальном приложении: «choice» (варианты ответа,
// проверяемые по ключу или критериям) и «open» (краткий ответ / листочки,
// проверяемые ИИ по эталону или критериям).
//
// Демонстрационные пробники помечены `demo: true` — они нужны, чтобы
// проверить весь цикл на защите: ответ -> ИИ-проверка -> фидбек -> курс.

import { BookOpen, Sigma } from 'lucide-react'

export const EXAM_TYPES = [
  { id: 'OGE', label: 'ОГЭ' },
  { id: 'EGE', label: 'ЕГЭ' },
]

export const EXAM_SUBJECTS = [
  {
    id: 'russian',
    title: 'Русский язык',
    inTitle: 'русскому языку',
    short: 'Русский',
    icon: BookOpen,
    examTypes: ['OGE', 'EGE'],
  },
  {
    id: 'math',
    title: 'Математика',
    inTitle: 'математике',
    short: 'Математика',
    icon: Sigma,
    examTypes: ['OGE', 'EGE'],
  },
]

let taskSeq = 0

export function examTask({
  id,
  kind,
  text,
  level,
  points,
  options,
  correctIndex,
  answer,
  criteria,
}) {
  taskSeq += 1

  return {
    id: id || `exam-task-${taskSeq}`,
    kind,
    text,
    level,
    points,
    options: kind === 'choice' ? options : undefined,
    correctIndex: kind === 'choice' ? correctIndex : undefined,
    answer: kind === 'open' ? answer : undefined,
    criteria: kind === 'open' ? criteria : undefined,
  }
}

// Демо-пробник «ОГЭ · Русский язык · 2024»: набор типовых заданий
// базового уровня, проверяемых через ИИ по условиям и критериям.
export const EXAMS = [
  {
    id: 'russian-oge-2024',
    subjectId: 'russian',
    subjectTitle: 'Русский язык',
    year: 2024,
    exam: 'OGE',
    source: 'official',
    demo: true,
    grade: '9',
    title: 'ОГЭ · Русский язык · 2024',
    minutes: 45,
    tasks: [
      examTask({
        id: 'r-oge-t1',
        kind: 'choice',
        text: 'Выберите слово, в котором ударение падает на первый слог.',
        level: 'basic',
        points: 1,
        options: ['торты', 'звонит', 'договор', 'красивее'],
        correctIndex: 0,
      }),
      examTask({
        id: 'r-oge-t2',
        kind: 'open',
        text: 'Запишите проверочное слово к слову «вода».',
        level: 'basic',
        points: 1,
        answer: 'воды',
        criteria:
          'Проверяемая безударная гласная ставится ударением: во́ды → «вода».',
      }),
      examTask({
        id: 'r-oge-t3',
        kind: 'choice',
        text: 'В каком ряду во всех словах пишется удвоенная согласная «н»?',
        level: 'advanced',
        points: 2,
        options: [
          'стеклянный, деревянный',
          'ветреный, серебряный',
          'кожаный, юный',
          'гусиный, оловянный',
        ],
        correctIndex: 0,
      }),
      examTask({
        id: 'r-oge-t4',
        kind: 'choice',
        text: 'В каком предложении между подлежащим и сказуемым нужно поставить тире?',
        level: 'advanced',
        points: 2,
        options: [
          'Москва — столица России.',
          'На улице тепло.',
          'Он пришёл домой поздно.',
          'Мы любим читать книги.',
        ],
        correctIndex: 0,
      }),
      examTask({
        id: 'r-oge-t5',
        kind: 'choice',
        text: 'Укажите словосочетание со связью «согласование».',
        level: 'high',
        points: 3,
        options: ['зелёная трава', 'читать книгу', 'очень быстро', 'выйти из дома'],
        correctIndex: 0,
      }),
    ],
  },
];

export function getExamById(id) {
  return EXAMS.find((exam) => exam.id === id) || null;
}

export function getExamsBySubjectId(subjectId) {
  return EXAMS.filter((exam) => exam.subjectId === subjectId);
}

export function getSubjectById(id) {
  return EXAM_SUBJECTS.find((subject) => subject.id === id) || null;
}

export function getExamSourceLabel(exam) {
  if (exam.demo) return 'Демо-задание';
  if (exam.source === 'official') return 'Официальный бланк';
  if (exam.source === 'open') return 'Открытый пробник';
  return 'Банк Alma';
}
