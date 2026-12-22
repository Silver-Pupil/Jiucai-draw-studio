import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Database,
  History,
  Info,
  KeyRound,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  Upload,
} from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Select } from '../ui/Select'
import { Switch } from '../ui/Field'
import { cn, downloadUrl } from '../../lib/utils'
import { DEFAULT_SETTINGS, applyAppearance, useAppStore } from '../../store/appStore'
import type { ApiChannel, AppearanceMaterial, ColorTheme, ModelCatalog, ModelConfig, Settings } from '../../lib/types'
import { fetchModelCatalog } from '../../lib/api'
import { providerOf } from '../../lib/models'
import { idbSet } from '../../lib/db'

type Tab = 'habits' | 'keys' | 'usage' | 'data'

const MATERIALS: { value: AppearanceMaterial; title: string; desc: string }[] = [
  { value: 'default', title: '默认主题', desc: '无玻璃模糊，保持原本项目的清爽界面。' },
  { value: 'frosted', title: '磨砂玻璃', desc: '保留当前磨砂效果，透明和模糊更明显。' },
]

const THEMES: { value: ColorTheme; title: string; desc: string; color: string }[] = [
  { value: 'neutral', title: '黑白默认', desc: '选中、悬浮和焦点使用中性黑白。', color: '#18181b' },
  { value: 'cyan', title: '青色点缀', desc: '保留之前的青色高亮，仅作颜色方案切换。', color: '#06b6d4' },
  { value: 'indigo', title: '靛蓝科技', desc: '主操作和选中态使用深蓝紫，更冷静、更偏工具感。', color: '#6366f1' },
  { value: 'rose', title: '玫瑰点缀', desc: '柔和玫瑰色强调，适合偏内容展示的场景。', color: '#f43f5e' },
  { value: 'emerald', title: '松绿专注', desc: '低饱和松绿色，长时间创作更耐看。', color: '#10b981' },
  { value: 'amber', title: '暖橙点缀', desc: '暖橙高亮，适合轻快、活泼的界面氛围。', color: '#f59e0b' },
]

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('habits')
  const { settings, setSettings, channels, activeChannelId, setActiveChannel, removeChannel, pushToast } = useAppStore()
  const addChannel = useAppStore((s) => s.addChannel)
  const records = useAppStore((s) => s.records)
  const conversations = useAppStore((s) => s.conversations)
  const clearRecords = useAppStore((s) => s.clearRecords)
  const clearConversations = useAppStore((s) => s.clearConversations)

  const [newKey, setNewKey] = useState('')
  const [adding, setAdding] = useState(false)
  const [syncing, setSyncing] = useState<string | null>(null)
  const [refreshTarget, setRefreshTarget] = useState<ApiChannel | null>(null)
  const [refreshCatalog, setRefreshCatalog] = useState<ModelCatalog | null>(null)
  const [refreshConfigs, setRefreshConfigs] = useState<Record<string, ModelConfig>>({})

  const closeRefresh = () => {
    setRefreshTarget(null)
    setRefreshCatalog(null)
    setRefreshConfigs({})
  }

  const saveRefreshedCatalog = () => {
    if (!refreshTarget || !refreshCatalog) return
    const channel = useAppStore.getState().channels.find((item) => item.id === refreshTarget.id)
    if (!channel) {
      pushToast('密钥已不存在，请重新刷新', 'error')
      closeRefresh()
      return
    }

    const imageModels = refreshCatalog.models.filter(
      (model) => refreshConfigs[model]?.enabled && refreshConfigs[model]?.capability === 'image',
    )
    const textModels = refreshCatalog.models.filter(
      (model) => refreshConfigs[model]?.enabled && refreshConfigs[model]?.capability === 'text',
    )
    useAppStore.getState().updateChannel(channel.id, {
      models: refreshCatalog.models,
      imageModels,
      textModels,
      modelConfigs: Object.fromEntries(refreshCatalog.models.map((model) => [
        model,
        { ...channel.modelConfigs?.[model], ...refreshConfigs[model], enabled: refreshConfigs[model]?.enabled ?? false },
      ])),
      modelsSyncedAt: Date.now(),
      updatedAt: Date.now(),
    })
    pushToast(`${channel.name} 模型配置已保存`, 'success')
    closeRefresh()
  }

  const imageOptions = useMemo(() => {
    const list: { value: string; label: string; hint?: string }[] = []
    for (const c of channels) for (const m of c.imageModels) list.push({ value: m, label: m, hint: c.name })
    return list
  }, [channels])

  const textOptions = useMemo(() => {
    const list: { value: string; label: string; hint?: string }[] = []
    for (const c of channels) for (const m of c.textModels) list.push({ value: m, label: m, hint: c.name })
    return list
  }, [channels])

  const stats = useMemo(() => {
    const done = records.filter((r) => r.status === 'done').length
    const failed = records.filter((r) => r.status === 'error').length
    const images = records.reduce((sum, r) => sum + r.images.length, 0)
    const byModel = new Map<string, number>()
    for (const r of records) byModel.set(r.model, (byModel.get(r.model) || 0) + 1)
    const topModel = [...byModel.entries()].sort((a, b) => b[1] - a[1])[0]
    return { total: records.length, done, failed, images, topModel }
  }, [records])

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeOnEscape={!refreshTarget}
      width={880}
      title="设置"
      subtitle="管理偏好、密钥、使用记录和本地数据。"
      bodyClassName="px-5 pb-5"
    >
      <div className="grid gap-4 md:grid-cols-[210px_minmax(0,1fr)]">
        <nav className="flex flex-col gap-1">
          {[
            { key: 'habits' as const, label: '习惯配置', icon: <Settings2 className="h-4 w-4" /> },
            { key: 'keys' as const, label: '密钥', icon: <KeyRound className="h-4 w-4" /> },
            { key: 'usage' as const, label: '使用记录', icon: <History className="h-4 w-4" /> },
            { key: 'data' as const, label: '数据管理', icon: <Database className="h-4 w-4" /> },
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={cn(
                'ui-menu-item flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[13px]',
                tab === item.key && 'ui-menu-item-active font-medium',
              )}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="min-w-0 max-h-[62vh] overflow-y-auto pr-1">
          {tab === 'habits' && (
            <div className="space-y-3">
              <Section icon={<Settings2 className="h-4 w-4" />} title="习惯配置" desc="常用偏好会立即保存，默认使用图片接口。">
                <div className="rounded-2xl border border-[var(--ui-divider)] p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[12px] font-semibold">模型默认值</div>
                      <div className="mt-0.5 text-[10px] ui-label-muted">每个页面按用途筛选模型，相同模型会保留各自所属密钥。</div>
                    </div>
                    <button onClick={() => setTab('keys')} className="ui-button-outline h-8 shrink-0 rounded-lg border px-2.5 text-[11px]">
                      管理密钥与刷新目录
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    <ModelRow
                      label="绘图默认模型"
                      hint="绘图页只显示图片模型。"
                      value={settings.imageModelSelection || settings.model}
                      options={imageOptions}
                      onChange={(v) => setSettings({ imageModelSelection: v, model: v })}
                    />
                    <ModelRow
                      label="提示词默认模型"
                      hint="提示词优化页只显示文本模型。"
                      value={settings.textModelSelection}
                      options={textOptions}
                      onChange={(v) => setSettings({ textModelSelection: v })}
                    />
                    <ModelRow
                      label="对话默认模型"
                      hint="对话页显示每把密钥拉取到的全部模型。"
                      value={settings.chatModelSelection}
                      options={textOptions}
                      onChange={(v) => setSettings({ chatModelSelection: v })}
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--ui-divider)] p-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[12px] font-semibold">外观质感</div>
                    <span className="text-[10px] ui-label-muted">可随时切换</span>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {MATERIALS.map((m) => (
                      <button
                        key={m.value}
                        onClick={() => {
                          setSettings({ appearanceMaterial: m.value })
                          applyAppearance(m.value, settings.colorTheme)
                        }}
                        className={cn(
                          'rounded-xl border p-2.5 text-left transition',
                          settings.appearanceMaterial === m.value ? 'ui-choice-active' : 'ui-choice',
                        )}
                      >
                        <div className="text-[12px] font-semibold">{m.title}</div>
                        <div className="mt-0.5 text-[10px] ui-text-muted">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--ui-divider)] p-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[12px] font-semibold">颜色主题</div>
                    <span className="text-[10px] ui-label-muted">独立于质感</span>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {THEMES.map((t) => (
                      <button
                        key={t.value}
                        onClick={() => {
                          setSettings({ colorTheme: t.value })
                          applyAppearance(settings.appearanceMaterial, t.value)
                        }}
                        className={cn(
                          'flex items-start gap-2 rounded-xl border p-2.5 text-left transition',
                          settings.colorTheme === t.value ? 'ui-choice-active' : 'ui-choice',
                        )}
                      >
                        <span className="mt-0.5 h-3 w-3 shrink-0 rounded-full" style={{ background: t.color }} />
                        <span>
                          <span className="block text-[12px] font-semibold">{t.title}</span>
                          <span className="mt-0.5 block text-[10px] ui-text-muted">{t.desc}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--ui-divider)] p-3">
                  <div className="text-[12px] font-semibold">输入与请求</div>
                  <div className="mt-2 space-y-2.5">
                    <ToggleRow label="按 Enter 直接提交" desc="关闭时使用 Ctrl/Cmd + Enter 提交。" checked={settings.enterSubmit} onChange={(v) => setSettings({ enterSubmit: v })} />
                    <ToggleRow label="提交后清空输入框" desc="保留参考图与遮罩不受影响。" checked={settings.clearInputAfterSubmit} onChange={(v) => setSettings({ clearInputAfterSubmit: v })} />
                    <ToggleRow label="重启后保留输入内容" desc="提示词草稿会保存在浏览器本地。" checked={settings.persistInputOnRestart} onChange={(v) => setSettings({ persistInputOnRestart: v })} />
                    <ToggleRow label="始终显示重试按钮" desc="失败记录也可以手动重新生成。" checked={settings.alwaysShowRetryButton} onChange={(v) => setSettings({ alwaysShowRetryButton: v })} />
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 text-[10px] font-medium ui-label-muted">API 模式</div>
                      <Select
                        compact
                        value={settings.apiMode}
                        options={[
                          { value: 'images', label: 'images（images/generations）' },
                          { value: 'responses', label: 'responses（/v1/responses）' },
                        ]}
                        onChange={(v) => setSettings({ apiMode: v as Settings['apiMode'] })}
                      />
                    </div>
                    <div>
                      <div className="mb-1 text-[10px] font-medium ui-label-muted">请求超时（秒）</div>
                      <input
                        type="number"
                        min={30}
                        step={10}
                        value={settings.timeout}
                        onChange={(e) => setSettings({ timeout: Math.max(30, Number(e.target.value) || 300) })}
                        className="ui-button-outline h-8 w-full rounded-[10px] border px-2.5 text-xs outline-none"
                      />
                    </div>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    <ToggleRow label="Codex CLI 兼容" desc="会附加严格的提示词约束，并关闭质量参数。" checked={settings.codexCli} onChange={(v) => setSettings({ codexCli: v })} />
                  </div>
                </div>
              </Section>
            </div>
          )}

          {tab === 'keys' && (
            <div className="space-y-3">
              <Section icon={<KeyRound className="h-4 w-4" />} title="密钥" desc="每把密钥独立保存模型目录，可随时切换。">
                <div className="space-y-2">
                  {channels.map((channel) => (
                    <ChannelRow
                      key={channel.id}
                      channel={channel}
                      active={channel.id === activeChannelId}
                      syncing={syncing === channel.id}
                      onUse={() => {
                        setActiveChannel(channel.id)
                        pushToast(`已切换到 ${channel.name}`)
                      }}
                      onSync={async () => {
                        setSyncing(channel.id)
                        try {
                          const catalog = await fetchModelCatalog({ baseUrl: channel.baseUrl, apiKey: channel.apiKey, timeout: settings.timeout })
                          const availableModels = new Set([...catalog.imageModels, ...catalog.textModels])
                          setRefreshTarget(channel)
                          setRefreshCatalog(catalog)
                          setRefreshConfigs(Object.fromEntries(catalog.models.map((model) => [model, {
                            ...channel.modelConfigs?.[model],
                            enabled: channel.modelConfigs?.[model]?.enabled ?? availableModels.has(model),
                            capability: channel.modelConfigs?.[model]?.capability ?? (
                              catalog.imageModels.includes(model) && !catalog.textModels.includes(model) ? 'image' : 'text'
                            ),
                            protocol: channel.modelConfigs?.[model]?.protocol ?? providerOf(model),
                          }])))
                        } catch (err) {
                          pushToast(`模型刷新失败：${(err as Error).message}`, 'error')
                        } finally {
                          setSyncing(null)
                        }
                      }}
                      onRemove={() => {
                        removeChannel(channel.id)
                        pushToast('已删除密钥')
                      }}
                    />
                  ))}
                  {!channels.length && <div className="rounded-xl border border-dashed border-[var(--ui-divider)] p-4 text-center text-[11px] ui-label-muted">还没有密钥</div>}
                </div>

                <div className="mt-3 rounded-2xl border border-[var(--ui-divider)] p-3">
                  <div className="text-[12px] font-semibold">添加密钥</div>
                  <div className="mt-2 flex gap-2">
                    <input
                      value={newKey}
                      onChange={(e) => setNewKey(e.target.value)}
                      placeholder="sk-..."
                      className="ui-input h-9 flex-1 rounded-xl border px-3 text-xs outline-none focus:ring-2 focus:ring-[var(--ui-accent-ring)]"
                    />
                    <button
                      disabled={adding || !newKey.trim()}
                      onClick={async () => {
                        setAdding(true)
                        try {
                          await addChannel({ apiKey: newKey.trim() })
                          setNewKey('')
                          pushToast('密钥已添加')
                        } catch (err) {
                          pushToast((err as Error).message, 'error')
                        } finally {
                          setAdding(false)
                        }
                      }}
                      className="ui-button-primary flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      添加
                    </button>
                  </div>
                  <p className="mt-2 text-[10px] ui-label-muted">默认接口：{DEFAULT_SETTINGS.baseUrl}/v1 · 密钥只保存在浏览器本地。</p>
                </div>
              </Section>
            </div>
          )}

          {tab === 'usage' && (
            <Section icon={<History className="h-4 w-4" />} title="使用记录" desc="仅统计本地浏览器中的数据。">
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['生成任务', String(stats.total)],
                  ['成功', String(stats.done)],
                  ['失败', String(stats.failed)],
                  ['产出图片', String(stats.images)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-[var(--ui-divider)] p-3">
                    <div className="text-[10px] ui-label-muted">{k}</div>
                    <div className="mt-1 text-lg font-semibold">{v}</div>
                  </div>
                ))}
              </div>
              <div className="mt-2 rounded-xl border border-[var(--ui-divider)] p-3 text-[11px]">
                常用模型：<span className="font-medium">{stats.topModel ? `${stats.topModel[0]}（${stats.topModel[1]} 次）` : '暂无'}</span>
              </div>
              <div className="mt-3 max-h-[260px] space-y-1.5 overflow-y-auto">
                {records.slice(0, 20).map((r) => (
                  <div key={r.id} className="flex items-center gap-2 rounded-lg border border-[var(--ui-divider)] px-2.5 py-1.5 text-[11px]">
                    <span className={cn('h-1.5 w-1.5 rounded-full', r.status === 'done' ? 'bg-emerald-500' : r.status === 'error' ? 'bg-red-500' : 'bg-amber-500')} />
                    <span className="min-w-0 flex-1 truncate">{r.prompt || '（无提示词）'}</span>
                    <span className="shrink-0 ui-label-muted">{r.model}</span>
                  </div>
                ))}
                {!records.length && <div className="py-6 text-center text-[11px] ui-label-muted">暂无记录</div>}
              </div>
            </Section>
          )}

          {tab === 'data' && (
            <Section icon={<Database className="h-4 w-4" />} title="数据管理" desc="所有数据保存在当前浏览器，清理后不可恢复。">
              <div className="space-y-2">
                <DangerRow
                  label="清空历史记录"
                  desc={`当前共 ${records.length} 条生成记录`}
                  action="清空"
                  onAction={() => {
                    clearRecords()
                    pushToast('历史记录已清空')
                  }}
                />
                <DangerRow
                  label="清空对话"
                  desc={`当前共 ${conversations.length} 个会话`}
                  action="清空"
                  onAction={() => {
                    clearConversations()
                    pushToast('对话已清空')
                  }}
                />
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ui-divider)] p-3">
                  <div>
                    <div className="text-[12px] font-semibold">导出数据</div>
                    <div className="mt-0.5 text-[10px] ui-label-muted">导出记录与会话的 JSON 备份。</div>
                  </div>
                  <button
                    onClick={() => {
                      const blob = new Blob(
                        [JSON.stringify({ records, conversations, exportedAt: new Date().toISOString() }, null, 2)],
                        { type: 'application/json' },
                      )
                      const url = URL.createObjectURL(blob)
                      downloadUrl(url, `klong-backup-${Date.now()}.json`)
                      setTimeout(() => URL.revokeObjectURL(url), 5000)
                    }}
                    className="ui-button-outline h-8 shrink-0 rounded-lg border px-3 text-[11px]"
                  >
                    导出
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ui-divider)] p-3">
                  <div>
                    <div className="text-[12px] font-semibold">导入数据</div>
                    <div className="mt-0.5 text-[10px] ui-label-muted">选择之前导出的 JSON 备份。</div>
                  </div>
                  <label className="ui-button-outline flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[11px]">
                    <Upload className="h-3.5 w-3.5" />
                    选择文件
                    <input
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        try {
                          const data = JSON.parse(await file.text())
                          if (Array.isArray(data.records)) {
                            useAppStore.setState({ records: data.records })
                            await idbSet('records', data.records)
                          }
                          if (Array.isArray(data.conversations)) {
                            useAppStore.setState({ conversations: data.conversations })
                            await idbSet('conversations', data.conversations)
                          }
                          pushToast('数据已导入')
                        } catch {
                          pushToast('文件格式不正确', 'error')
                        } finally {
                          e.target.value = ''
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </Section>
          )}
        </div>
      </div>
      {refreshTarget && refreshCatalog && (
        <Modal
          open
          onClose={closeRefresh}
          title="确认保存密钥"
          subtitle="下面是这把密钥从固定接口拉取到的模型目录。勾选要启用的模型，再设置用途和协议。"
          width={576}
          zIndexClassName="z-[100]"
          className="rounded-3xl"
        >
          <div className="space-y-4">
            <div className="ui-panel flex items-center justify-between gap-3 p-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="ui-panel-icon ui-panel-icon-key shrink-0"><KeyRound className="h-4 w-4" /></span>
                <div className="min-w-0">
                  <p className="ui-text-strong truncate text-sm font-semibold">{refreshTarget.name}</p>
                  <p className="ui-label-muted mt-0.5 truncate text-xs">{refreshTarget.keyMask}</p>
                </div>
              </div>
              <span className="ui-tag-pill shrink-0 px-2 py-0 text-[10px]">
                {Object.values(refreshConfigs).filter((config) => config.enabled).length}/{refreshCatalog.models.length} 个已选
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <Info className="h-4 w-4 text-[var(--ui-accent)]" />
              <span className="ui-text-muted">接口由环境配置固定为 {refreshTarget.baseUrl}</span>
            </div>

            <div className="ui-metric-card p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="ui-text-strong inline-flex items-center gap-1.5 text-xs font-semibold">
                  <Database className="h-3.5 w-3.5" />模型目录
                </span>
                <span className="ui-label-muted text-[11px]">
                  已选 {Object.values(refreshConfigs).filter((config) => config.enabled).length} 个
                </span>
              </div>
              <div className="custom-scrollbar max-h-80 overflow-y-auto rounded-xl border border-[var(--ui-card-border)] bg-[var(--ui-control-bg)] p-2">
                <div className="grid gap-2">
                  {refreshCatalog.models.map((model) => {
                    const config = refreshConfigs[model]
                    const enabled = config?.enabled === true
                    return (
                      <div key={model} className={cn(
                        'rounded-lg border border-[var(--ui-card-border)] bg-[var(--ui-panel-bg)] px-2.5 py-2 transition-opacity',
                        !enabled && 'opacity-60',
                      )}>
                        <div className="flex min-w-0 items-center gap-2">
                          <button
                            type="button"
                            aria-label={enabled ? `取消选择 ${model}` : `选择 ${model}`}
                            aria-pressed={enabled}
                            title={enabled ? '取消选择此模型' : '选择此模型'}
                            onClick={() => setRefreshConfigs((current) => ({
                              ...current,
                              [model]: { ...current[model], enabled: !enabled },
                            }))}
                            className={cn('ui-model-toggle', enabled && 'ui-model-toggle-active')}
                          >
                            {enabled && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          </button>
                          <span className="ui-text-strong min-w-0 flex-1 truncate text-xs font-medium" title={model}>{model}</span>
                        </div>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          <div className="flex min-w-0 items-center gap-2 text-[11px]">
                            <span className="ui-label-muted w-7 shrink-0">用途</span>
                            <Select
                              compact
                              portal
                              className="min-w-0 flex-1"
                              buttonClassName="ui-control h-8 rounded-xl px-2 text-[11px]"
                              menuClassName="min-w-[9rem]"
                              value={config?.capability ?? 'text'}
                              options={[{ value: 'image', label: '画图' }, { value: 'text', label: '文字' }]}
                              onChange={(value) => setRefreshConfigs((current) => ({
                                ...current,
                                [model]: { ...current[model], capability: value as ModelConfig['capability'] },
                              }))}
                              disabled={!enabled}
                            />
                          </div>
                          <div className="flex min-w-0 items-center gap-2 text-[11px]">
                            <span className="ui-label-muted w-7 shrink-0">协议</span>
                            <Select
                              compact
                              portal
                              className="min-w-0 flex-1"
                              buttonClassName="ui-control h-8 rounded-xl px-2 text-[11px]"
                              menuClassName="min-w-[9rem]"
                              value={config?.protocol ?? 'openai'}
                              options={[{ value: 'openai', label: 'OpenAI' }, { value: 'gemini', label: 'Gemini' }]}
                              onChange={(value) => setRefreshConfigs((current) => ({
                                ...current,
                                [model]: { ...current[model], protocol: value as ModelConfig['protocol'] },
                              }))}
                              disabled={!enabled}
                            />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {!Object.values(refreshConfigs).some((config) => config.enabled) && (
              <p className="ui-label-muted text-xs">至少选择一个模型后才能保存这把密钥。</p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="ui-button-outline h-9 rounded-xl border px-4 text-xs" onClick={closeRefresh}>取消</button>
              <button
                type="button"
                className="ui-button-primary h-9 rounded-xl border px-4 text-xs disabled:cursor-not-allowed disabled:opacity-45"
                disabled={!Object.values(refreshConfigs).some((config) => config.enabled)}
                onClick={saveRefreshedCatalog}
              >
                确认保存
              </button>
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  )
}

function Section({ icon, title, desc, children }: { icon: React.ReactNode; title: string; desc: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[var(--ui-divider)] bg-[var(--ui-panel-bg)] p-3.5">
      <div className="mb-3 flex items-start gap-2">
        <span className="ui-section-icon">{icon}</span>
        <div>
          <div className="text-[13px] font-semibold">{title}</div>
          <div className="mt-0.5 text-[10px] ui-label-muted">{desc}</div>
        </div>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  )
}

function ModelRow({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string
  hint: string
  value: string
  options: { value: string; label: string; hint?: string }[]
  onChange: (v: string) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ui-divider)] px-3 py-2">
      <div className="min-w-0">
        <div className="text-[11px] font-medium">{label}</div>
        <div className="mt-0.5 text-[10px] ui-label-muted">{hint}</div>
      </div>
      <div className="w-[220px] shrink-0">
        <Select compact value={value} options={options} onChange={onChange} placeholder="未选择" searchable />
      </div>
    </div>
  )
}

function ToggleRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[11px] font-medium">{label}</div>
        <div className="mt-0.5 text-[10px] ui-label-muted">{desc}</div>
      </div>
      <Switch checked={checked} onChange={onChange} />
    </div>
  )
}

function DangerRow({ label, desc, action, onAction }: { label: string; desc: string; action: string; onAction: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ui-divider)] p-3">
      <div>
        <div className="text-[12px] font-semibold">{label}</div>
        <div className="mt-0.5 text-[10px] ui-label-muted">{desc}</div>
      </div>
      <button onClick={onAction} className="ui-danger-panel flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--ui-danger-border)] px-3 text-[11px]">
        <Trash2 className="h-3.5 w-3.5" />
        {action}
      </button>
    </div>
  )
}

function ChannelRow({
  channel,
  active,
  syncing,
  onUse,
  onSync,
  onRemove,
}: {
  channel: ApiChannel
  active: boolean
  syncing: boolean
  onUse: () => void
  onSync: () => void
  onRemove: () => void
}) {
  return (
    <div className={cn('rounded-xl border p-2.5', active ? 'ui-choice-active' : 'border-[var(--ui-divider)]')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ui-muted-surface)]">
          <KeyRound className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[12px] font-semibold">{channel.name}</span>
            {active && <Check className="h-3 w-3 text-emerald-600" />}
          </div>
          <div className="truncate text-[10px] ui-label-muted">
            {channel.keyMask} · {channel.models.length} 个模型 · {channel.baseUrl.replace(/^https?:\/\//, '')}
          </div>
        </div>
        <button onClick={onUse} disabled={active} className="ui-button-outline flex h-7 shrink-0 items-center justify-center rounded-lg border px-2 text-[10px] disabled:opacity-50">
          使用
        </button>
        <button onClick={onSync} disabled={syncing} className="ui-button-outline flex h-7 shrink-0 items-center justify-center gap-1 rounded-lg border px-2 text-[10px]">
          <RefreshCw className={cn('h-3 w-3', syncing && 'animate-spin')} />
          {syncing ? '拉取中...' : '刷新模型'}
        </button>
        <button onClick={onRemove} className="ml-auto rounded-lg p-1.5 text-[var(--ui-danger-fg)] transition hover:bg-[var(--ui-danger-bg)]">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
