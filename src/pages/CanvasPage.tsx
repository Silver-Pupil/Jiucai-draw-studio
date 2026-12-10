import { Frame } from 'lucide-react'

export function CanvasPage() {
  return (
    <main className="mx-auto w-full max-w-[1240px] flex-1 px-3 pt-10 sm:px-5">
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--ui-divider)] bg-[var(--ui-card-bg)]">
          <Frame className="h-6 w-6 ui-label-muted" />
        </span>
        <p className="text-sm font-medium">功能准备中</p>
        <p className="max-w-sm text-xs ui-label-muted">画布功能正在打磨，当前可在绘图站完成生成、改图与历史管理。</p>
      </div>
    </main>
  )
}
