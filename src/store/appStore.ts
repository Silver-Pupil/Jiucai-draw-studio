import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  ApiChannel,
  AppearanceMaterial,
  ChatConversation,
  ColorTheme,
  GenerationRecord,
  Settings,
} from '../lib/types'
import { DEFAULT_IMAGE_MODEL, DEFAULT_TEXT_MODEL, isGeminiImageModel, keyMask, pickImageModels, pickTextModels } from '../lib/models'
import { FALLBACK_BASE_URL, fetchModelCatalog } from '../lib/api'
import { idbGet, idbSet } from '../lib/db'
import { uid } from '../lib/utils'

export const DEFAULT_SETTINGS: Settings = {
  baseUrl: FALLBACK_BASE_URL,
  apiKey: '',
  model: DEFAULT_IMAGE_MODEL,
  imageModelSelection: DEFAULT_IMAGE_MODEL,
  textModelSelection: DEFAULT_TEXT_MODEL,
  chatModelSelection: DEFAULT_TEXT_MODEL,
  timeout: 300,
  apiMode: 'images',
  codexCli: false,
  imageLoadingMode: 'auto',
  appearanceMaterial: 'frosted',
  colorTheme: 'neutral',
  clearInputAfterSubmit: false,
  persistInputOnRestart: true,
  alwaysShowRetryButton: false,
  enterSubmit: false,
}

export type ToastKind = 'success' | 'error' | 'info'
export interface ToastItem {
  id: string
  kind: ToastKind
  message: string
}

interface AddChannelInput {
  apiKey: string
  baseUrl?: string
  name?: string
  models?: string[]
}

interface AppState {
  settings: Settings
  channels: ApiChannel[]
  activeChannelId: string | null
  records: GenerationRecord[]
  conversations: ChatConversation[]
  hydrated: boolean
  toasts: ToastItem[]

  setSettings: (patch: Partial<Settings>) => void
  addChannel: (input: AddChannelInput) => Promise<ApiChannel>
  updateChannel: (id: string, patch: Partial<ApiChannel>) => void
  removeChannel: (id: string) => void
  syncChannel: (id: string) => Promise<ApiChannel>
  setActiveChannel: (id: string) => void

  addRecord: (record: GenerationRecord) => void
  updateRecord: (id: string, patch: Partial<GenerationRecord>) => void
  removeRecords: (ids: string[]) => void
  toggleFavorite: (ids: string[]) => void
  reorderRecords: (fromId: string, toId: string) => void
  clearRecords: () => void

  createConversation: (model: string, channelId: string) => ChatConversation
  updateConversation: (id: string, patch: Partial<ChatConversation>) => void
  removeConversation: (id: string) => void
  clearConversations: () => void

  hydrate: () => Promise<void>
  pushToast: (message: string, kind?: ToastKind) => void
  dismissToast: (id: string) => void
}

let persistTimer: ReturnType<typeof setTimeout> | null = null
function persistRecords(records: GenerationRecord[]) {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => void idbSet('records', records), 200)
}
let chatTimer: ReturnType<typeof setTimeout> | null = null
function persistConversations(list: ChatConversation[]) {
  if (chatTimer) clearTimeout(chatTimer)
  chatTimer = setTimeout(() => void idbSet('conversations', list), 200)
}

export function applyAppearance(material: AppearanceMaterial, theme: ColorTheme) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.appearanceMaterial = material
  root.dataset.colorTheme = theme
  try {
    localStorage.setItem('klong-appearance-material', material)
    localStorage.setItem('klong-color-theme', theme)
  } catch {
    /* noop */
  }
}

export function applyThemeMode(mode: 'light' | 'dark' | 'system') {
  if (typeof document === 'undefined') return
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark)
  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.dataset.theme = mode
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#09090b' : '#f9fafb')
  try {
    localStorage.setItem('klong-theme-mode', mode)
  } catch {
    /* noop */
  }
}

export function readThemeMode(): 'light' | 'dark' | 'system' {
  try {
    const raw = localStorage.getItem('klong-theme-mode')
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw
  } catch {
    /* noop */
  }
  return 'system'
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,
      channels: [],
      activeChannelId: null,
      records: [],
      conversations: [],
      hydrated: false,
      toasts: [],

      setSettings: (patch) => {
        const next = { ...get().settings, ...patch }
        set({ settings: next })
        if (patch.appearanceMaterial || patch.colorTheme) {
          applyAppearance(next.appearanceMaterial, next.colorTheme)
        }
      },

      addChannel: async (input) => {
        const apiKey = input.apiKey.trim()
        if (!apiKey) throw new Error('请填写密钥 Key')
        const catalog = input.models?.length
          ? {
              models: input.models,
              imageModels: pickImageModels(input.models),
              textModels: pickTextModels(input.models),
            }
          : await fetchModelCatalog({ baseUrl: input.baseUrl || FALLBACK_BASE_URL, apiKey, timeout: get().settings.timeout })
        const now = Date.now()
        const existing = get().channels.find((c) => c.apiKey === apiKey)
        const channel: ApiChannel = {
          id: existing?.id || uid('ch_'),
          name: input.name?.trim() || existing?.name || `密钥 ${get().channels.length + 1}`,
          apiKey,
          keyMask: keyMask(apiKey),
          baseUrl: input.baseUrl || FALLBACK_BASE_URL,
          models: catalog.models,
          imageModels: catalog.imageModels,
          textModels: catalog.textModels,
          modelsSyncedAt: now,
          addedAt: existing?.addedAt || now,
          updatedAt: now,
        }
        set((s) => ({
          channels: existing ? s.channels.map((c) => (c.id === channel.id ? channel : c)) : [...s.channels, channel],
          activeChannelId: s.activeChannelId || channel.id,
          settings: {
            ...s.settings,
            apiKey: '',
            model: s.settings.imageModelSelection || catalog.imageModels[0] || s.settings.model,
            imageModelSelection: s.settings.imageModelSelection || catalog.imageModels[0] || '',
            textModelSelection: s.settings.textModelSelection || catalog.textModels[0] || '',
            chatModelSelection: s.settings.chatModelSelection || catalog.textModels[0] || '',
          },
        }))
        return channel
      },

      updateChannel: (id, patch) =>
        set((s) => ({
          channels: s.channels.map((c) =>
            c.id === id
              ? {
                  ...c,
                  ...patch,
                  keyMask: patch.apiKey ? keyMask(patch.apiKey) : c.keyMask,
                  updatedAt: Date.now(),
                }
              : c,
          ),
        })),

      removeChannel: (id) =>
        set((s) => {
          const channels = s.channels.filter((c) => c.id !== id)
          return {
            channels,
            activeChannelId: s.activeChannelId === id ? channels[0]?.id ?? null : s.activeChannelId,
          }
        }),

      syncChannel: async (id) => {
        const channel = get().channels.find((c) => c.id === id)
        if (!channel) throw new Error('密钥不存在或已被删除')
        const catalog = await fetchModelCatalog({
          baseUrl: channel.baseUrl,
          apiKey: channel.apiKey,
          timeout: get().settings.timeout,
        })
        const modelConfigs = Object.fromEntries(catalog.models.map((model) => [model, {
          ...channel.modelConfigs?.[model],
          protocol: channel.modelConfigs?.[model]?.protocol || (isGeminiImageModel(model) ? 'gemini' : 'openai'),
          capability: channel.modelConfigs?.[model]?.capability || (catalog.imageModels.includes(model) ? 'image' : 'text'),
          enabled: channel.modelConfigs?.[model]?.enabled !== false,
        }]))
        const updated: ApiChannel = {
          ...channel,
          models: catalog.models,
          imageModels: catalog.imageModels,
          textModels: catalog.textModels,
          modelConfigs,
          modelsSyncedAt: Date.now(),
          updatedAt: Date.now(),
        }
        set((s) => ({ channels: s.channels.map((c) => (c.id === id ? updated : c)) }))
        return updated
      },

      setActiveChannel: (id) => set({ activeChannelId: id }),

      addRecord: (record) => {
        const records = [record, ...get().records]
        set({ records })
        persistRecords(records)
      },
      updateRecord: (id, patch) => {
        const records = get().records.map((r) => (r.id === id ? { ...r, ...patch } : r))
        set({ records })
        persistRecords(records)
      },
      removeRecords: (ids) => {
        const records = get().records.filter((r) => !ids.includes(r.id))
        set({ records })
        persistRecords(records)
      },
      toggleFavorite: (ids) => {
        const records = get().records.map((r) =>
          ids.includes(r.id) ? { ...r, favorite: !r.favorite } : r,
        )
        set({ records })
        persistRecords(records)
      },
      reorderRecords: (fromId, toId) => {
        const list = [...get().records]
        const from = list.findIndex((r) => r.id === fromId)
        const to = list.findIndex((r) => r.id === toId)
        if (from < 0 || to < 0 || from === to) return
        const [moved] = list.splice(from, 1)
        list.splice(to, 0, moved)
        set({ records: list })
        persistRecords(list)
      },
      clearRecords: () => {
        set({ records: [] })
        persistRecords([])
      },

      createConversation: (model, channelId) => {
        const conv: ChatConversation = {
          id: uid('conv_'),
          title: '新对话',
          model,
          channelId,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [],
        }
        const conversations = [conv, ...get().conversations]
        set({ conversations })
        persistConversations(conversations)
        return conv
      },
      updateConversation: (id, patch) => {
        const conversations = get().conversations.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c,
        )
        set({ conversations })
        persistConversations(conversations)
      },
      removeConversation: (id) => {
        const conversations = get().conversations.filter((c) => c.id !== id)
        set({ conversations })
        persistConversations(conversations)
      },
      clearConversations: () => {
        set({ conversations: [] })
        persistConversations([])
      },

      hydrate: async () => {
        const [records, conversations] = await Promise.all([
          idbGet<GenerationRecord[]>('records'),
          idbGet<ChatConversation[]>('conversations'),
        ])
        const { settings } = get()
        applyAppearance(settings.appearanceMaterial, settings.colorTheme)
        set({
          records: records || [],
          conversations: conversations || [],
          hydrated: true,
        })
      },

      pushToast: (message, kind = 'info') => {
        const toast: ToastItem = { id: uid('t_'), kind, message }
        set((s) => ({ toasts: [...s.toasts, toast] }))
        setTimeout(() => get().dismissToast(toast.id), 2600)
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'klong-draw-store',
      partialize: (state) => ({
        settings: state.settings,
        channels: state.channels,
        activeChannelId: state.activeChannelId,
      }),
    },
  ),
)

/** 当前选中渠道（缺失时回退到第一个）。 */
export function useActiveChannel(): ApiChannel | null {
  return useAppStore((s) => {
    const id = s.activeChannelId
    return (id ? s.channels.find((c) => c.id === id) : undefined) || s.channels[0] || null
  })
}
