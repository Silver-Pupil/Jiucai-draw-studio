import { useEffect, useRef, useState } from 'react'
import { Brush, Eraser, RotateCcw, Trash2 } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { buildMaskPng, cn, downloadUrl, loadImage } from '../../lib/utils'

/** 遮罩编辑器：在输出图上涂抹可编辑区域，导出 OpenAI 兼容的 mask.png。 */
export function MaskEditorDialog({
  open,
  image,
  onClose,
  onSubmit,
}: {
  open: boolean
  image: string
  onClose: () => void
  onSubmit: (maskDataUrl: string) => void
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const paintRef = useRef<HTMLCanvasElement | null>(null)
  const overlayRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const lastRef = useRef<{ x: number; y: number } | null>(null)

  const [tool, setTool] = useState<'brush' | 'eraser'>('brush')
  const [size, setSize] = useState(36)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState({ w: 0, h: 0 })

  useEffect(() => {
    if (!open) return
    setReady(false)
    let alive = true
    void (async () => {
      try {
        const img = await loadImage(image)
        if (!alive) return
        const w = img.naturalWidth
        const h = img.naturalHeight
        const paint = document.createElement('canvas')
        paint.width = w
        paint.height = h
        paintRef.current = paint
        const overlay = document.createElement('canvas')
        overlay.width = w
        overlay.height = h
        overlayRef.current = overlay
        setReady(true)
      } catch {
        /* ignore */
      }
    })()
    return () => {
      alive = false
    }
  }, [open, image])

  // 计算显示尺寸
  useEffect(() => {
    if (!ready) return
    const stage = stageRef.current
    if (!stage) return
    const fit = () => {
      const paint = paintRef.current
      if (!paint) return
      const ratio = paint.width / paint.height
      const maxW = stage.clientWidth
      const maxH = Math.min(window.innerHeight * 0.56, 560)
      let w = maxW
      let h = w / ratio
      if (h > maxH) {
        h = maxH
        w = h * ratio
      }
      setView({ w, h })
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [ready, open])

  const redraw = () => {
    const overlay = overlayRef.current
    const paint = paintRef.current
    const img = imgRef.current
    if (!overlay || !paint || !img) return
    const ctx = overlay.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, overlay.width, overlay.height)
    ctx.drawImage(img, 0, 0, overlay.width, overlay.height)
    ctx.save()
    ctx.globalAlpha = 0.45
    ctx.fillStyle = 'rgb(59 130 246)'
    ctx.globalCompositeOperation = 'source-over'
    // 在涂抹处着色预览
    const tmp = document.createElement('canvas')
    tmp.width = overlay.width
    tmp.height = overlay.height
    const tctx = tmp.getContext('2d')!
    tctx.drawImage(paint, 0, 0)
    // 把 paint 的 alpha 转成蓝色蒙层
    const data = tctx.getImageData(0, 0, tmp.width, tmp.height)
    for (let i = 0; i < data.data.length; i += 4) {
      const a = data.data[i + 3]
      if (a > 12) {
        data.data[i] = 59
        data.data[i + 1] = 130
        data.data[i + 2] = 246
        data.data[i + 3] = 170
      } else {
        data.data[i + 3] = 0
      }
    }
    tctx.putImageData(data, 0, 0)
    ctx.globalAlpha = 1
    ctx.drawImage(tmp, 0, 0)
    ctx.restore()
  }

  const pos = (e: React.PointerEvent) => {
    const canvas = overlayRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height
    return { x, y }
  }

  const dot = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const r = size / 2
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  const draw = (p: { x: number; y: number }, prev: { x: number; y: number } | null) => {
    const paint = paintRef.current
    if (!paint) return
    const ctx = paint.getContext('2d')
    if (!ctx) return
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over'
    ctx.fillStyle = 'rgba(0,0,0,1)'
    ctx.strokeStyle = 'rgba(0,0,0,1)'
    if (prev) {
      ctx.lineWidth = size
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(prev.x, prev.y)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
    }
    dot(ctx, p.x, p.y)
    redraw()
  }

  const clear = () => {
    const paint = paintRef.current
    paint?.getContext('2d')?.clearRect(0, 0, paint.width, paint.height)
    redraw()
  }

  const submit = async () => {
    const paint = paintRef.current
    if (!paint) return
    setBusy(true)
    try {
      const mask = await buildMaskPng(image, paint)
      onSubmit(mask)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      width={860}
      title="编辑遮罩"
      subtitle="涂抹需要重新生成的区域，遮罩主图会固定排在第一张。"
      icon={
        <span className="ui-section-icon h-8 w-8 rounded-xl">
          <Brush className="h-4 w-4" />
        </span>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <div className="text-[11px] ui-label-muted">未涂抹区域保持原图不变</div>
          <div className="flex gap-2">
            <button onClick={onClose} className="ui-button-outline h-9 rounded-xl border px-4 text-sm">
              取消
            </button>
            <button
              onClick={() => void submit()}
              disabled={busy}
              className="ui-button-primary h-9 rounded-xl border px-4 text-sm font-medium disabled:opacity-50"
            >
              提交遮罩编辑
            </button>
          </div>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="ui-segmented">
          <button
            onClick={() => setTool('brush')}
            className={cn('ui-segmented-item flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs', tool === 'brush' && 'ui-segmented-item-active')}
          >
            <Brush className="h-3.5 w-3.5" />
            画笔
          </button>
          <button
            onClick={() => setTool('eraser')}
            className={cn('ui-segmented-item flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs', tool === 'eraser' && 'ui-segmented-item-active')}
          >
            <Eraser className="h-3.5 w-3.5" />
            橡皮
          </button>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-[var(--ui-control-border)] bg-[var(--ui-control-bg)] px-3 py-1.5">
          <span className="text-[11px] ui-label-muted">笔刷</span>
          <input
            type="range"
            min={8}
            max={160}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="ui-range w-28"
          />
          <span className="w-8 text-right text-[11px] ui-text-muted">{size}</span>
        </div>
        <button onClick={clear} className="ui-button-outline ml-auto flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs">
          <RotateCcw className="h-3.5 w-3.5" />
          清空遮罩
        </button>
        <button
          onClick={() => downloadUrl(image, `klong-source-${Date.now()}.png`)}
          className="ui-button-outline flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs"
        >
          <Trash2 className="h-3.5 w-3.5" />
          下载主图
        </button>
      </div>

      <div ref={stageRef} className="flex w-full justify-center">
        {ready && view.w > 0 ? (
          <div className="relative overflow-hidden rounded-2xl border border-[var(--ui-divider)]" style={{ width: view.w, height: view.h }}>
            <img ref={imgRef} src={image} alt="遮罩主图" className="absolute inset-0 h-full w-full object-contain select-none" draggable={false} />
            <canvas
              ref={overlayRef}
              width={paintRef.current?.width || 1}
              height={paintRef.current?.height || 1}
              className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                drawingRef.current = true
                const p = pos(e)
                if (p) {
                  lastRef.current = p
                  draw(p, null)
                }
              }}
              onPointerMove={(e) => {
                if (!drawingRef.current) return
                const p = pos(e)
                if (!p) return
                draw(p, lastRef.current)
                lastRef.current = p
              }}
              onPointerUp={() => {
                drawingRef.current = false
                lastRef.current = null
              }}
              onPointerLeave={() => {
                drawingRef.current = false
                lastRef.current = null
              }}
            />
          </div>
        ) : (
          <div className="h-64 w-full animate-pulse rounded-2xl bg-[var(--ui-muted-surface)]" />
        )}
      </div>
    </Modal>
  )
}
