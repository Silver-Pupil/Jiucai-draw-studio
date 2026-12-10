import { CircleHelp, Hand, ListChecks, MousePointer2 } from 'lucide-react'
import { Modal } from '../ui/Modal'

const SECTIONS = [
  {
    icon: <Hand className="h-4 w-4" />,
    title: '多选记录',
    body: '在历史记录卡片上左右滑动，即可选中或取消选中该卡片。',
  },
  {
    icon: <ListChecks className="h-4 w-4" />,
    title: '批量操作',
    body: '选中一条或多条记录后，页面底部会出现操作栏，支持批量收藏、批量删除，或全选当前可见记录。',
  },
  {
    icon: <MousePointer2 className="h-4 w-4" />,
    title: '拖拽与快捷键',
    body: '使用鼠标在空白处拖拽框选；按住 Shift 或 Ctrl 并点击卡片，可添加或移除单项。再次框选已选中的卡片会将其取消选中，点击卡片外任意空白处可取消所有选择。',
  },
]

export function GuideDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      width={520}
      title="操作指南"
      subtitle="多选、批量操作和拖拽排序的快捷说明。"
      icon={
        <span className="ui-section-icon h-8 w-8 rounded-xl">
          <CircleHelp className="h-4 w-4" />
        </span>
      }
      footer={
        <div className="flex justify-end">
          <button onClick={onClose} className="ui-button-primary h-9 rounded-xl border px-4 text-sm font-medium">
            我知道了
          </button>
        </div>
      }
    >
      <div className="space-y-2">
        {SECTIONS.map((s) => (
          <div key={s.title} className="rounded-2xl border border-[var(--ui-divider)] bg-[var(--ui-panel-bg)] p-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ui-muted-surface)] text-[var(--ui-fg-muted)]">
                {s.icon}
              </span>
              <span className="text-[13px] font-semibold">{s.title}</span>
            </div>
            <p className="mt-2 text-[12px] leading-5 ui-text-muted">{s.body}</p>
          </div>
        ))}
      </div>
    </Modal>
  )
}
