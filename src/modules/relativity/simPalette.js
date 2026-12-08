// Единая палитра интерактивных моделей (canvas не умеет CSS-переменные).
// Цвета читаются из актуальной темы документа, поэтому модели выглядят
// одинаково уместно и в светлой, и в тёмной теме.

const FALLBACK_ACCENT = '#6fcd97'

function cssVar(name, fallback) {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
  return value || fallback
}

export function simPalette() {
  const light = document.documentElement.dataset.theme === 'light'

  return {
    light,
    bg: light ? '#f4f2ec' : '#131719',
    // Мягкое тёмное пятно внутри светлой темы (например, корпус поезда).
    body: light ? '#e2e6df' : '#223038',
    bodyDetail: light ? '#c3ccc4' : '#3a4a52',
    outline: light ? 'rgba(42, 51, 48, 0.28)' : 'rgba(255, 255, 255, 0.16)',
    ink: light ? '#2f3833' : '#c9d4cd',
    dim: light ? '#5f6b64' : '#99a39d',
    platform: light ? '#d9ded6' : '#20252a',
    accent: cssVar('--color-accent', FALLBACK_ACCENT),
    accentStrong: cssVar('--color-accent-strong', FALLBACK_ACCENT),
  }
}
