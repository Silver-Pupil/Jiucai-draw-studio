import { Check, MessageCircle, ShoppingBag } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { cn } from '../../lib/utils'
import { GET_KEY_URL } from '../../lib/api'

const PLANS = [
  {
    name: '基础套餐',
    price: '¥0.01',
    unit: '一张',
    badge: '轻量体验，适合小众漫画、头像、壁纸和灵感草图。',
    tag: '统一 ¥0.01/张',
    features: ['适合个人灵感、头像、壁纸和角色草图', '本地历史记录，提示词可复用'],
    highlight: false,
  },
  {
    name: '标准套餐',
    price: '¥0.01',
    unit: '一张',
    badge: 'AI短剧和漫剧创作推荐，适合分镜、角色和短视频配图。',
    tag: '统一 ¥0.01/张',
    features: ['适合漫剧分镜、短视频封面和带货素材', '兼顾电商/跨境电商日常上新配图'],
    highlight: false,
  },
  {
    name: '专业套餐',
    price: '¥0.01',
    unit: '一张',
    badge: '推荐给高频出图场景，适合AI短剧/漫剧、电商和销售群体。',
    tag: '统一 ¥0.01/张',
    features: ['适合批量分镜、商品图、海报和场景图', '覆盖账号矩阵、小众漫画和长期项目'],
    highlight: true,
  },
]

export function PricingDialog({ open, onClose, onContact }: { open: boolean; onClose: () => void; onContact: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      width={840}
      title="购买套餐"
      subtitle="所有套餐统一按 ¥0.01/张展示。"
      icon={
        <span className="ui-section-icon h-8 w-8 rounded-xl">
          <ShoppingBag className="h-4 w-4" />
        </span>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={cn(
              'relative flex flex-col rounded-2xl border p-4',
              plan.highlight ? 'border-[var(--ui-accent-border-strong)] bg-[var(--ui-accent-soft)]' : 'border-[var(--ui-divider)] bg-[var(--ui-panel-bg)]',
            )}
          >
            {plan.highlight && (
              <span className="absolute right-3 top-3 rounded-full border border-[var(--ui-divider)] bg-[var(--ui-panel-bg)] px-2 py-0.5 text-[10px] font-medium">
                推荐套餐
              </span>
            )}
            <div className="text-[13px] font-semibold">{plan.name}</div>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="text-[26px] font-semibold tracking-tight">{plan.price}</span>
              <span className="text-xs ui-text-muted">/ 张</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="rounded-full border border-[var(--ui-divider)] px-2 py-0.5 text-[10px] font-medium">统一单价</span>
              <span className="text-[10px] ui-label-muted">{plan.tag}</span>
            </div>
            <p className="mt-2.5 text-[11px] leading-5 ui-text-muted">{plan.badge}</p>
            <div className="mt-3 rounded-xl border border-[var(--ui-divider)] px-2.5 py-1.5 text-[10px] font-medium">
              {plan.name === '基础套餐' ? '图片本地保存 · 隐私安全' : plan.name === '标准套餐' ? '历史记录 · 随时追溯' : '私密素材 · 本地管理'}
            </div>
            <ul className="mt-3 space-y-1.5">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-1.5 text-[11px] leading-5">
                  <Check className="mt-1 h-3 w-3 shrink-0 ui-text-muted" />
                  {f}
                </li>
              ))}
            </ul>
            <a
              href={GET_KEY_URL}
              target="_blank"
              rel="noreferrer"
              className={cn(
                'mt-4 flex h-9 items-center justify-center rounded-xl border text-xs font-medium transition',
                plan.highlight ? 'ui-button-primary' : 'ui-button-outline',
              )}
            >
              购买
            </a>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-[var(--ui-divider)] bg-[var(--ui-panel-bg)] p-3.5">
        <div>
          <div className="text-[13px] font-semibold">联系客服定制</div>
          <p className="mt-1 text-[11px] ui-text-muted">批量额度、团队使用、API 接入、接口异常或专属套餐，都可以扫码咨询客服。</p>
        </div>
        <button onClick={onContact} className="ui-button-outline flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs">
          <MessageCircle className="h-3.5 w-3.5" />
          扫码咨询
        </button>
      </div>
    </Modal>
  )
}
