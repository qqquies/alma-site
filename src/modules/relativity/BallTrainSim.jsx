import { useEffect, useRef, useState } from 'react'
import useAnimationFrame from '../../lib/useAnimationFrame'
import { simPalette } from './simPalette'
import './BallTrainSim.css'

const VIEW_W = 640
const VIEW_H = 290
const RAIL_Y = 250
const LOCO_W = 140
const LOCO_H = 44
const WAGON_W = 120
const WAGON_H = 40
const GAP = 10
const TOTAL_LEN = LOCO_W + GAP + WAGON_W
const TIME_ZOOM = 4

function BallTrainSim() {
  const canvasRef = useRef(null)
  const [running, setRunning] = useState(true)
  const [trainSpeed, setTrainSpeed] = useState(20)
  const [ballSpeed, setBallSpeed] = useState(5)
  const [ballFlying, setBallFlying] = useState(false)

  const frontX = useRef(-TOTAL_LEN - 40)
  const ballX = useRef(0)
  const ballActive = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const dpr = window.devicePixelRatio || 1
    canvas.width = VIEW_W * dpr
    canvas.height = VIEW_H * dpr
    canvas.getContext('2d').scale(dpr, dpr)
  }, [])

  function handleThrow() {
    if (ballActive.current) return
    ballActive.current = true
    ballX.current = frontX.current - 52
    setBallFlying(true)
  }

  function drawLabel(ctx, text, x, y, palette) {
    ctx.fillStyle = palette.dim
    ctx.font = '13px "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(text, x, y)
  }

  function drawStickman(ctx, x, feetY, palette) {
    ctx.strokeStyle = palette.ink
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(x, feetY - 34, 5, 0, Math.PI * 2)
    ctx.moveTo(x, feetY - 29)
    ctx.lineTo(x, feetY - 12)
    ctx.moveTo(x - 7, feetY - 22)
    ctx.lineTo(x + 7, feetY - 22)
    ctx.moveTo(x, feetY - 12)
    ctx.lineTo(x - 6, feetY)
    ctx.moveTo(x, feetY - 12)
    ctx.lineTo(x + 6, feetY)
    ctx.stroke()
    ctx.lineWidth = 1
  }

  function drawPassenger(ctx, px, roofY, palette) {
    ctx.strokeStyle = palette.ink
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(px - 9, roofY + 27)
    ctx.quadraticCurveTo(px, roofY + 15, px + 9, roofY + 27)
    ctx.stroke()
    ctx.lineWidth = 1
    ctx.fillStyle = palette.ink
    ctx.beginPath()
    ctx.arc(px, roofY + 13, 4.5, 0, Math.PI * 2)
    ctx.fill()
  }

  function drawTrain(ctx, palette) {
    const fx = frontX.current
    const roofY = RAIL_Y - LOCO_H

    ctx.fillStyle = palette.dim
    ctx.globalAlpha = 0.55
    ctx.fillRect(0, RAIL_Y + 9, VIEW_W, 2)
    ctx.globalAlpha = 1

    ctx.strokeStyle = palette.outline
    ctx.fillStyle = palette.body
    ctx.beginPath()
    ctx.moveTo(fx - LOCO_W, roofY + 6)
    ctx.quadraticCurveTo(fx - LOCO_W, roofY, fx - LOCO_W + 14, roofY)
    ctx.lineTo(fx - 26, roofY)
    ctx.quadraticCurveTo(fx, roofY, fx, roofY + 22)
    ctx.lineTo(fx, RAIL_Y)
    ctx.lineTo(fx - LOCO_W, RAIL_Y)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = palette.bodyDetail
    ctx.fillRect(fx - 54, roofY + 9, 36, 18)
    ctx.fillRect(fx - 100, roofY + 9, 36, 18)

    ctx.strokeStyle = palette.dim
    ctx.beginPath()
    ctx.moveTo(fx - 78, roofY)
    ctx.lineTo(fx - 88, roofY - 14)
    ctx.moveTo(fx - 98, roofY)
    ctx.lineTo(fx - 88, roofY - 14)
    ctx.moveTo(fx - 102, roofY - 14)
    ctx.lineTo(fx - 74, roofY - 14)
    ctx.stroke()

    const wx = fx - LOCO_W - GAP
    ctx.fillStyle = palette.body
    ctx.fillRect(wx - WAGON_W, RAIL_Y - WAGON_H, WAGON_W, WAGON_H)
    ctx.strokeRect(wx - WAGON_W, RAIL_Y - WAGON_H, WAGON_W, WAGON_H)
    ctx.fillStyle = palette.bodyDetail
    ctx.fillRect(wx - 108, RAIL_Y - WAGON_H + 11, 32, 18)
    ctx.fillRect(wx - 62, RAIL_Y - WAGON_H + 11, 32, 18)

    ctx.fillStyle = palette.bodyDetail
    for (const wheelDx of [fx - 34, fx - 106, wx - 30, wx - 92]) {
      ctx.beginPath()
      ctx.arc(wheelDx, RAIL_Y + 2, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }

    ctx.fillStyle = palette.dim
    ctx.fillRect(fx - LOCO_W - 8, RAIL_Y - 14, 10, 4)

    drawPassenger(ctx, fx - 36, roofY, palette)
  }

  function drawFrame() {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    const palette = simPalette()

    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)

    drawTrain(ctx, palette)

    ctx.fillStyle = palette.platform
    ctx.fillRect(40, 138, 180, 14)
    ctx.fillStyle = palette.body
    ctx.globalAlpha = 0.7
    ctx.fillRect(52, 152, 10, 96)
    ctx.fillRect(196, 152, 10, 96)
    ctx.globalAlpha = 1

    drawStickman(ctx, 130, 138, palette)

    drawLabel(ctx, 'человек на платформе', 130, 94, palette)
    // Подпись у поезда: сразу видно, что движется и с какой скоростью.
    // Стоит над вагоном, чтобы не пересекаться с подписью мяча.
    drawLabel(
      ctx,
      `поезд: ${trainSpeed} м/с →`,
      Math.max(80, frontX.current - LOCO_W - GAP - WAGON_W / 2),
      RAIL_Y - LOCO_H - 20,
      palette,
    )

    if (ballActive.current) {
      drawBall(ctx, ballX.current, RAIL_Y - 56, palette)
      drawLabel(
        ctx,
        `мяч: ${trainSpeed + ballSpeed} м/с`,
        Math.min(ballX.current, VIEW_W - 70),
        RAIL_Y - 76,
        palette,
      )
    } else {
      // До броска мяч лежит у пассажира в вагоне — видно, откуда полетит.
      drawBall(ctx, frontX.current - 58, RAIL_Y - LOCO_H + 22, palette)
    }
  }

  // Мяч: сфера с бликом и следом, чтобы читался как движущийся предмет.
  function drawBall(ctx, x, y, palette) {
    // Затухающий след позади мяча.
    if (ballActive.current) {
      ctx.fillStyle = palette.accentStrong
      for (const [offset, alpha] of [[-16, 0.35], [-26, 0.2], [-36, 0.1]]) {
        ctx.globalAlpha = alpha
        ctx.beginPath()
        ctx.arc(x + offset, y, 5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    ctx.beginPath()
    ctx.arc(x, y, 9, 0, Math.PI * 2)
    ctx.fillStyle = palette.accentStrong
    ctx.shadowColor = palette.accentStrong
    ctx.shadowBlur = 10
    ctx.fill()
    ctx.shadowBlur = 0
    // Блик сверху-слева: объёмная сфера, а не плоская точка.
    ctx.beginPath()
    ctx.arc(x - 3, y - 3, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
    ctx.fill()
  }

  useAnimationFrame((dt) => {
    const scaledDt = dt * TIME_ZOOM

    frontX.current += trainSpeed * scaledDt
    if (frontX.current - TOTAL_LEN > VIEW_W + 60) {
      frontX.current = -60
    }

    if (ballActive.current) {
      ballX.current += (trainSpeed + ballSpeed) * scaledDt
      if (ballX.current > VIEW_W + 30) {
        ballActive.current = false
        setBallFlying(false)
      }
    }

    drawFrame()
  }, running)

  const fmt = (value) => String(value).replace('.', ',')

  return (
    <figure className="sim bt">
      <div className="sim-title">
        Картина глазами человека на платформе (он наверху, на возвышении).
        Анимация ускорена, но соотношения скоростей соблюдены точно.
      </div>
      <canvas ref={canvasRef} />
      <div className="sim-controls">
        <button
          type="button"
          className="sim-button"
          onClick={handleThrow}
          disabled={!running || ballFlying}
        >
          Бросить мяч
        </button>
        <button type="button" className="sim-button" onClick={() => setRunning(!running)}>
          {running ? 'Пауза' : 'Продолжить'}
        </button>
      </div>
      <div className="bt-sliders">
        <div className="sim-slider">
          <label htmlFor="train-speed">Скорость поезда: {trainSpeed} м/с</label>
          <input
            id="train-speed"
            type="range"
            min="5"
            max="40"
            step="5"
            value={trainSpeed}
            onChange={(event) => setTrainSpeed(parseInt(event.target.value, 10))}
          />
        </div>
        <div className="sim-slider">
          <label htmlFor="ball-speed">
            Скорость мяча в вагоне: {ballSpeed} м/с
          </label>
          <input
            id="ball-speed"
            type="range"
            min="2"
            max="15"
            step="1"
            value={ballSpeed}
            onChange={(event) => setBallSpeed(parseInt(event.target.value, 10))}
          />
        </div>
      </div>
      <p className="bt-result">
        Для человека на платформе мяч летит со скоростью{' '}
        <strong>{fmt(trainSpeed + ballSpeed)} м/с</strong> — это сумма двух
        скоростей.
      </p>
    </figure>
  )
}

export default BallTrainSim
