// Карта пробелов ученика и план повторного варианта.
//
// Карта строится по результатам проверки: где потеряны баллы — там пробел.
// Каждое задание варианта привязано к умению через поле skill, а критерии
// грамотности — через код (ГК1–ГК4, ФК1, К7–К10). По карте составляется
// курс: урок по одному умению генерируется в момент открытия.

import { getSkill } from './skills'
import { makeRng } from '../teacher/rng'

// Код критерия грамотности → умение из реестра.
const LITERACY_SKILL_BY_CODE = {
  'ГК1': 'ru-orthography',
  'ГК2': 'ru-punctuation',
  'ГК3': 'ru-grammar',
  'ГК4': 'ru-speech',
  'ФК1': 'ru-factual',
  'К7': 'ru-orthography',
  'К8': 'ru-punctuation',
  'К9': 'ru-grammar',
  'К10': 'ru-speech',
}

// [{skillId, title, hint, group, lost, tasks}] — по убыванию потерянных баллов.
export function buildGapMap(exam, results, literacy, literacyApplied = true) {
  const bySkill = new Map()

  function add(skillId, lost, taskLabel) {
    if (!skillId || lost <= 0) return

    const skill = getSkill(skillId)
    const entry = bySkill.get(skillId) || {
      skillId,
      title: skill?.title || 'Тема задания',
      hint: skill?.hint || '',
      group: skill?.group || 'test',
      lost: 0,
      tasks: [],
    }

    entry.lost += lost
    if (taskLabel && !entry.tasks.includes(taskLabel)) {
      entry.tasks.push(taskLabel)
    }

    bySkill.set(skillId, entry)
  }

  ;(Array.isArray(results) ? results : []).forEach((item) => {
    const task = exam.tasks[item.taskIndex]
    add(task?.skill, (item.maxPoints || 0) - (item.earned || 0), task?.number)
  })

  // Грамотность: пока суммарный объём работ меньше норматива, баллы
  // не начисляются вообще — пробелами это считать нельзя.
  if (literacy && literacyApplied) {
    ;(literacy.rows || []).forEach((row) => {
      add(LITERACY_SKILL_BY_CODE[row.code], row.max - row.earned, row.code)
    })
  }

  return [...bySkill.values()].sort((a, b) => b.lost - a.lost)
}

// Повторная работа по слабым умениям: задания берём только из позиций
// варианта (тексты ФИПИ не придумываем), порядок перемешан по seed.
// Письменные работы не повторяем — их тренируют уроки, а не пересдача.
export function buildRetakePlan(exam, gaps, seed) {
  const rng = makeRng(seed || 1)
  const picked = []
  const seen = new Set()

  ;(Array.isArray(gaps) ? gaps : [])
    .filter((gap) => gap.group === 'test')
    .slice(0, 5)
    .forEach((gap) => {
      exam.tasks
        .filter((task) => task.skill === gap.skillId)
        .forEach((task) => {
          if (seen.has(task.id)) return
          seen.add(task.id)
          picked.push(task)
        })
    })

  return picked.length > 0 ? rng.shuffle(picked) : []
}
