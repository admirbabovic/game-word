import { useEffect, useRef, type RefObject } from 'react'

interface SnowfallCanvasProps {
  topRowRefs: RefObject<(HTMLDivElement | null)[]>
  active: boolean
}

interface Snowflake {
  x: number
  y: number
  radius: number
  speedY: number
  driftAmp: number
  driftSpeed: number
  phase: number
  opacity: number
}

interface TileAnchor {
  left: number
  right: number
  top: number
  width: number
}

const BINS_PER_TILE = 16
const MAX_SNOW_HEIGHT = 24
const TILE_COUNT = 5

export function SnowfallCanvas({ topRowRefs, active }: SnowfallCanvasProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const capCanvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (!active) return
    const bgCanvas = bgCanvasRef.current
    const capCanvas = capCanvasRef.current
    if (!bgCanvas || !capCanvas) return

    const bgCtx = bgCanvas.getContext('2d')
    const capCtx = capCanvas.getContext('2d')
    if (!bgCtx || !capCtx) return

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const snowMaps: Float32Array[] = Array.from(
      { length: TILE_COUNT },
      () => new Float32Array(BINS_PER_TILE),
    )

    let anchors: (TileAnchor | null)[] = Array.from(
      { length: TILE_COUNT },
      () => null,
    )

    const measureTiles = () => {
      const elements = topRowRefs.current ?? []
      anchors = Array.from({ length: TILE_COUNT }, (_, idx) => {
        const el = elements[idx]
        if (!el) return null
        const rect = el.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) return null
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          width: rect.width,
        }
      })
    }

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)

      for (const canvas of [bgCanvas, capCanvas]) {
        canvas.width = Math.floor(width * dpr)
        canvas.height = Math.floor(height * dpr)
        canvas.style.width = `${width}px`
        canvas.style.height = `${height}px`
      }

      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      capCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      measureTiles()
    }

    const flakeCount = Math.max(42, Math.min(85, Math.floor(width / 10)))
    const createFlake = (randomY: boolean): Snowflake => ({
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -6 - Math.random() * 40,
      radius: 1.5 + Math.random() * 2.4,
      speedY: 22 + Math.random() * 32,
      driftAmp: 8 + Math.random() * 14,
      driftSpeed: 0.6 + Math.random() * 1.0,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.65 + Math.random() * 0.35,
    })

    const flakes: Snowflake[] = Array.from({ length: flakeCount }, () =>
      createFlake(true),
    )

    const depositSnow = (tileIdx: number, relX: number, amount: number) => {
      const bins = snowMaps[tileIdx]
      const center = Math.max(
        0,
        Math.min(BINS_PER_TILE - 1, Math.floor(relX * BINS_PER_TILE)),
      )

      // Distribute across neighboring bins for a natural rounded snow pillow
      const kernel = [
        [-2, 0.25],
        [-1, 0.6],
        [0, 1.0],
        [1, 0.6],
        [2, 0.25],
      ] as const

      for (const [offset, weight] of kernel) {
        const idx = center + offset
        if (idx < 0 || idx >= BINS_PER_TILE) continue
        // Taper gently at the very left and right corners of each block
        const edgeFactor =
          idx === 0 || idx === BINS_PER_TILE - 1
            ? 0.45
            : idx === 1 || idx === BINS_PER_TILE - 2
              ? 0.78
              : 1
        bins[idx] = Math.min(
          MAX_SNOW_HEIGHT * edgeFactor,
          bins[idx] + amount * weight * edgeFactor,
        )
      }
    }

    const smoothSnow = () => {
      for (let t = 0; t < TILE_COUNT; t++) {
        const bins = snowMaps[t]
        for (let i = 1; i < BINS_PER_TILE - 1; i++) {
          const avg = (bins[i - 1] + bins[i] * 4 + bins[i + 1]) / 6
          bins[i] = avg
        }
        // Keep ends naturally tapered so snow sits cleanly on top of each tile
        bins[0] = Math.min(bins[0], bins[1] * 0.68)
        bins[BINS_PER_TILE - 1] = Math.min(
          bins[BINS_PER_TILE - 1],
          bins[BINS_PER_TILE - 2] * 0.68,
        )
      }
    }

    resize()

    const observer = new ResizeObserver(() => measureTiles())
    for (const el of topRowRefs.current ?? []) {
      if (el) observer.observe(el)
    }
    window.addEventListener('resize', resize)

    let rafId = 0
    let lastTime = performance.now()
    let elapsed = 0
    let smoothTimer = 0

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      elapsed += dt
      smoothTimer += dt

      bgCtx.clearRect(0, 0, width, height)
      capCtx.clearRect(0, 0, width, height)

      // Update & draw falling snowflakes behind the Wordle board
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        const prevY = f.y
        f.y += f.speedY * dt
        const drawX =
          f.x + Math.sin(elapsed * f.driftSpeed + f.phase) * f.driftAmp

        // Check landing on the top edge of any Row-0 block
        let landed = false
        for (let t = 0; t < TILE_COUNT; t++) {
          const a = anchors[t]
          if (!a) continue
          if (drawX >= a.left + 1 && drawX <= a.right - 1) {
            const relX = (drawX - a.left) / a.width
            const binIdx = Math.min(
              BINS_PER_TILE - 1,
              Math.max(0, Math.floor(relX * BINS_PER_TILE)),
            )
            const surfaceY = a.top - snowMaps[t][binIdx]
            if (prevY <= surfaceY + 4 && f.y >= surfaceY) {
              depositSnow(t, relX, 0.45 + f.radius * 0.16)
              flakes[i] = createFlake(false)
              landed = true
              break
            }
          }
        }

        if (landed) continue

        if (f.y > height + 10) {
          flakes[i] = createFlake(false)
          continue
        }

        // Subtle frosty-blue halo makes white snowflakes crisp on the light winter theme
        bgCtx.beginPath()
        bgCtx.arc(drawX, f.y, f.radius + 0.9, 0, Math.PI * 2)
        bgCtx.fillStyle = `rgba(29, 95, 167, ${(f.opacity * 0.16).toFixed(3)})`
        bgCtx.fill()

        bgCtx.beginPath()
        bgCtx.arc(drawX, f.y, f.radius, 0, Math.PI * 2)
        bgCtx.fillStyle = `rgba(255, 255, 255, ${f.opacity.toFixed(3)})`
        bgCtx.fill()
      }

      // Gentle steady time-based snow accumulation so prolonged thinking builds thicker drifts
      const steadyRate = dt * 0.14
      for (let t = 0; t < TILE_COUNT; t++) {
        if (!anchors[t]) continue
        const bins = snowMaps[t]
        for (let i = 0; i < BINS_PER_TILE; i++) {
          const norm = i / (BINS_PER_TILE - 1)
          const arch = Math.sin(norm * Math.PI) // natural crown across tile width
          const cap = MAX_SNOW_HEIGHT * (0.28 + 0.72 * arch)
          if (bins[i] < cap) {
            bins[i] = Math.min(cap, bins[i] + steadyRate * (0.35 + 0.65 * arch))
          }
        }
      }

      if (smoothTimer > 0.25) {
        smoothSnow()
        smoothTimer = 0
      }

      // Draw accumulated snow caps sitting on top of each Row-0 block
      for (let t = 0; t < TILE_COUNT; t++) {
        const a = anchors[t]
        if (!a) continue
        const bins = snowMaps[t]

        let maxH = 0
        for (let i = 0; i < BINS_PER_TILE; i++) {
          if (bins[i] > maxH) maxH = bins[i]
        }
        if (maxH < 0.6) continue

        const baseY = a.top + 1
        const stepX = a.width / (BINS_PER_TILE - 1)

        capCtx.save()
        capCtx.beginPath()
        capCtx.moveTo(a.left, baseY)

        for (let i = 0; i < BINS_PER_TILE; i++) {
          const px = a.left + i * stepX
          const py = baseY - bins[i]
          if (i === 0) {
            capCtx.lineTo(px, py)
          } else {
            const prevX = a.left + (i - 1) * stepX
            const prevY = baseY - bins[i - 1]
            const midX = (prevX + px) / 2
            const midY = (prevY + py) / 2
            capCtx.quadraticCurveTo(prevX, prevY, midX, midY)
          }
        }

        const lastX = a.left + (BINS_PER_TILE - 1) * stepX
        const lastY = baseY - bins[BINS_PER_TILE - 1]
        capCtx.lineTo(lastX, lastY)
        capCtx.lineTo(a.right, baseY)
        capCtx.closePath()

        // Crisp white snow pillow with subtle frost-blue shading & contour
        const grad = capCtx.createLinearGradient(0, baseY - maxH, 0, baseY)
        grad.addColorStop(0, '#ffffff')
        grad.addColorStop(0.75, '#f4f8fc')
        grad.addColorStop(1, '#dce8f5')
        capCtx.fillStyle = grad
        capCtx.fill()

        capCtx.strokeStyle = 'rgba(29, 95, 167, 0.32)'
        capCtx.lineWidth = 1
        capCtx.stroke()
        capCtx.restore()
      }

      rafId = window.requestAnimationFrame(frame)
    }

    rafId = window.requestAnimationFrame(frame)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      observer.disconnect()
    }
  }, [active, topRowRefs])

  return (
    <>
      <canvas
        ref={bgCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
      />
      <canvas
        ref={capCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20"
      />
    </>
  )
}
