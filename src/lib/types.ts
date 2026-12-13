export type ApiMode = 'images' | 'responses'
export type AppearanceMaterial = 'default' | 'frosted'
export type ColorTheme = 'neutral' | 'cyan' | 'indigo' | 'rose' | 'emerald' | 'amber'
export type OutputFormat = 'png' | 'jpeg' | 'webp'
export type Quality = 'auto' | 'low' | 'medium' | 'high'
export type Moderation = 'auto' | 'low'
export type RecordStatus = 'running' | 'done' | 'error'

export interface ModelConfig {
  displayName?: string
  image?: boolean
  text?: boolean
  protocol?: 'openai' | 'gemini'
  capability?: 'image' | 'text'
  enabled?: boolean
  supportsQuality?: boolean
  supportsN?: boolean
  supportsModeration?: boolean
  supportsSize?: boolean
}

export interface ApiChannel {
  id: string
  name: string
  apiKey: string
  keyMask: string
  baseUrl: string
  models: string[]
  imageModels: string[]
  textModels: string[]
  modelConfigs?: Record<string, ModelConfig>
  modelsSyncedAt?: number
  addedAt: number
  updatedAt: number
  lastCheckedAt?: number
  quota?: { remaining?: number; total?: number; unit?: string } | null
}

export interface Settings {
  baseUrl: string
  apiKey: string
  model: string
  imageModelSelection: string
  textModelSelection: string
  chatModelSelection: string
  timeout: number
  apiMode: ApiMode
  codexCli: boolean
  imageLoadingMode: 'auto' | 'eager'
  appearanceMaterial: AppearanceMaterial
  colorTheme: ColorTheme
  clearInputAfterSubmit: boolean
  persistInputOnRestart: boolean
  alwaysShowRetryButton: boolean
  enterSubmit: boolean
}

export interface GenerationParams {
  size: string
  quality: Quality
  output_format: OutputFormat
  output_compression: number | null
  moderation: Moderation
  n: number
}

export interface GenerationRecord {
  id: string
  prompt: string
  model: string
  channelId: string
  baseUrl: string
  params: GenerationParams
  actualParams?: Partial<GenerationParams>
  referenceImages?: string[]
  maskImage?: string | null
  status: RecordStatus
  images: string[]
  createdAt: number
  finishedAt?: number
  error?: string
  favorite?: boolean
  order?: number
  revisedPrompts?: string[]
  durationMs?: number
}

export interface ChatImageAttachment {
  dataUrl: string
  name: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  images?: string[]
  createdAt: number
  status?: 'streaming' | 'done' | 'error'
  error?: string
  model?: string
}

export interface ChatConversation {
  id: string
  title: string
  model: string
  channelId: string
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
}

export interface ModelCatalog {
  models: string[]
  imageModels: string[]
  textModels: string[]
}

export interface GenerateRequest {
  baseUrl: string
  apiKey: string
  protocol?: 'openai' | 'gemini'
  apiMode: ApiMode
  codexCli: boolean
  model: string
  prompt: string
  params: GenerationParams
  referenceImages?: string[]
  maskImage?: string | null
  signal?: AbortSignal
}

export interface GenerateResult {
  images: string[]
  actualParams?: Partial<GenerationParams>
  revisedPrompts?: string[]
}
