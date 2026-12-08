// Баллы за грамотность.
//
// Модель (запрос literacy) только перечисляет ошибки с цитатами и НЕ
// выставляет баллы: опыты показали, что она пропускает тонкие опечатки.
// Баллы по ГК1–ГК4/ФК1 (ОГЭ) и К7–К10 (ЕГЭ) считает этот модуль по
// официальным порогам ФИПИ из варианта.

// Тип ошибки из ответа модели → категория норм по формулировкам ФИПИ.
const CATEGORY_BY_TYPE = {
  'орфография': 'орфографическая',
  'пунктуация': 'пунктуационная',
  'грамматика': 'грамматическая',
  'речь': 'речевая',
  'фактическая': 'фактическая',
}

export function errorCategory(type) {
  return CATEGORY_BY_TYPE[String(type ?? '')] || 'речевая'
}

// Сколько ошибок каждой категории нашла модель.
export function countByCategory(errors) {
  const counts = {}

  ;(Array.isArray(errors) ? errors : []).forEach((error) => {
    const category = errorCategory(error?.type)
    counts[category] = (counts[category] || 0) + 1
  })

  return counts
}

// Пороги критериев К7–К10 ЕГЭ (орфография, пунктуация, грамматика, речь):
// 0 ошибок → 3 балла, 1–2 → 2, 3–4 → 1, 5 и больше → 0.
export function egeThresholds(max) {
  if (Number(max) >= 3) {
    return [
      { max: 0, points: 3 },
      { max: 2, points: 2 },
      { max: 4, points: 1 },
      { max: Infinity, points: 0 },
    ]
  }

  return [
    { max: 0, points: Number(max) || 1 },
    { max: Infinity, points: 0 },
  ]
}

// Первый порог, который «вмещает» найденное число ошибок.
export function scoreByThreshold(count, thresholds) {
  const value = Math.max(0, Number(count) || 0)
  const row = (thresholds || []).find((item) => value <= item.max)
  return row ? row.points : 0
}

// Максимум баллов критерия по его порогам.
export function maxScoreByThresholds(thresholds) {
  return Math.max(0, ...(thresholds || []).map((item) => item.points))
}

// Строки грамотности: [{code, name, max, count, earned}] по списку критериев.
// counts — результат countByCategory, categoryOf — код критерия → категория.
export function literacyRows(criteriaDefs, counts, categoryOf, thresholdsOf) {
  return (criteriaDefs || []).map((criterion) => {
    const category = categoryOf(criterion)
    const count = counts[category] || 0
    const thresholds = thresholdsOf(criterion)

    return {
      code: criterion.code,
      name: criterion.name,
      max: maxScoreByThresholds(thresholds),
      count,
      earned: scoreByThreshold(count, thresholds),
    }
  })
}

// Отметка по шкале варианта: rows вида [[min, max, '4'], ...].
export function scaleMark(scale, score) {
  const rows = scale?.rows
  if (!Array.isArray(rows)) return ''

  const value = Number(score) || 0
  const row = rows.find(([min, max]) => value >= min && value <= max)
  return row ? String(row[2]) : ''
}
