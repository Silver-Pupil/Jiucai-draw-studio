import { useEffect, useState } from 'react'

export type RouteName = 'login' | 'draw' | 'prompt' | 'chat' | 'canvas'

const PATH_TO_ROUTE: Record<string, RouteName> = {
  '/': 'draw',
  '/draw': 'draw',
  '/prompt': 'prompt',
  '/optimizer': 'prompt',
  '/chat': 'chat',
  '/canvas': 'canvas',
  '/login': 'login',
}

const ROUTE_TO_HASH: Record<RouteName, string> = {
  draw: '#/draw',
  prompt: '#/prompt',
  chat: '#/chat',
  canvas: '#/canvas',
  login: '#/login',
}

function normalizeHash(hash: string): string {
  const raw = hash.trim().replace(/^#/, '').trim()
  if (!raw) return '/'
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`
  return withSlash.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/'
}

export function currentRoute(hash = typeof window === 'undefined' ? '' : window.location.hash): RouteName {
  return PATH_TO_ROUTE[normalizeHash(hash)] ?? 'draw'
}

export function routeHash(route: RouteName): string {
  return ROUTE_TO_HASH[route] ?? '#/draw'
}

export function navigateTo(route: RouteName) {
  if (typeof window === 'undefined') return
  const hash = routeHash(route)
  if (window.location.hash !== hash) window.location.hash = hash
}

export function useRoute(): RouteName {
  const [route, setRoute] = useState<RouteName>(() => currentRoute())
  useEffect(() => {
    const onChange = () => setRoute(currentRoute())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function useNavigate() {
  return navigateTo
}
