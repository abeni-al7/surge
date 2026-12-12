// Shared cases live on the Surge API for 30 days. The page keeps the
// delete key for each link it made, so the maker can take a link down early.

import { checkShared, type SharedCase } from '@surge/core'

const API = (import.meta.env.VITE_SURGE_API as string | undefined) ?? ''
const KEYS = 'surge.delete-keys'

export interface Shared {
  id: string
  expiresAt: string
}

export async function share(doc: SharedCase): Promise<Shared> {
  const res = await call('/api/cases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(doc) })
  const body = (await res.json()) as Shared & { deleteKey: string }
  const keys = readKeys()
  keys[body.id] = body.deleteKey
  localStorage.setItem(KEYS, JSON.stringify(keys))
  return { id: body.id, expiresAt: body.expiresAt }
}

export async function load(id: string): Promise<{ doc: SharedCase; expiresAt: string }> {
  if (!/^[a-z2-7]{26}$/.test(id)) throw new Error('This link is not a Surge link.')
  const res = await call(`/api/cases/${id}`)
  const body = (await res.json()) as { case: unknown; expiresAt: string }
  // The server checks shape and limits too; the page checks again before trusting it.
  try {
    return { doc: checkShared(body.case), expiresAt: body.expiresAt }
  } catch (e) {
    throw new Error(`This shared case could not be read (${(e as Error).message}).`)
  }
}

export const canDelete = (id: string) => Object.hasOwn(readKeys(), id)

export async function remove(id: string): Promise<void> {
  const keys = readKeys()
  const key = keys[id]
  if (!key) throw new Error('This browser did not make that link, so it cannot delete it.')
  await call(`/api/cases/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${key}` } })
  delete keys[id]
  localStorage.setItem(KEYS, JSON.stringify(keys))
}

export const linkFor = (id: string) => `${location.origin}/s/${id}`

export function sharedIdFromPath(path: string): string | null {
  const m = /^\/s\/([a-z2-7]{26})\/?$/.exec(path)
  return m ? m[1]! : null
}

function readKeys(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(KEYS) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

async function call(path: string, init?: RequestInit): Promise<Response> {
  let res: Response
  try {
    res = await fetch(`${API}${path}`, init)
  } catch {
    throw new Error('The share service could not be reached. It may be waking up: try again in half a minute.')
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { detail?: string } | null
    throw new Error(body?.detail ?? `The share service answered ${res.status}.`)
  }
  return res
}
