import { MessageCircle } from 'lucide-react'
import { Modal } from '../ui/Modal'
import qqQr from '../../assets/qq-qrcode.webp'
import wechatQr from '../../assets/wechat-qrcode.webp'

export function SupportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      width={560}
      title="联系客服"
      subtitle="选择 QQ 售后群或微信客服，扫码联系。"
      icon={
        <span className="ui-section-icon h-8 w-8 rounded-xl">
          <MessageCircle className="h-4 w-4" />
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
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          {
            title: 'QQ 售后群',
            desc: '套餐开通、使用问题、公告通知',
            src: qqQr,
            alt: 'QQ 售后群二维码',
          },
          {
            title: '微信客服',
            desc: '批量额度、接口异常、定制需求',
            src: wechatQr,
            alt: '微信客服二维码',
          },
        ].map((item) => (
          <div key={item.title} className="flex flex-col items-center rounded-2xl border border-[var(--ui-divider)] bg-[var(--ui-panel-bg)] p-4">
            <div className="text-[13px] font-semibold">{item.title}</div>
            <p className="mt-1 text-center text-[11px] ui-label-muted">{item.desc}</p>
            <div className="mt-3 overflow-hidden rounded-xl border border-[var(--ui-divider)] bg-white p-1.5">
              <img src={item.src} alt={item.alt} className="h-[180px] w-[180px] object-contain" />
            </div>
            <p className="mt-2 text-center text-[10px] ui-label-muted">扫码加入</p>
          </div>
        ))}
      </div>
      <p className="mt-4 rounded-xl border border-[var(--ui-divider)] bg-[var(--ui-muted-surface)] px-3 py-2 text-[11px] leading-5 ui-text-muted">
        微信添加请备注：恐龙绘图站；QQ 群可用于售后通知和使用交流。示例二维码可在 <code className="rounded bg-black/5 px-1 dark:bg-white/10">src/assets</code> 中替换为你自己的客服码。
      </p>
    </Modal>
  )
}
