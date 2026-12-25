import { env } from '@/config/env'
import { storage } from '@/utils/storage'
import { STORAGE_KEYS } from '@/config/storageKeys'

/**
 * The holder's side of a check-off link: the wire format of `/api/shared-list`, and what
 * this browser keeps so that ticking things off works in a shop with no signal.
 *
 * Nothing here touches the signed-in app's state. Whoever opens the link usually has no
 * account, and somebody who does is still only a guest on this list.
 */

export interface SharedItem {
  id: string
  name: string
  quantity: string
  unit: string | null
  notes: string | null
  categoryId: string | null
  isBought: boolean
}

export interface SharedList {
  listName: string
  storeName: string | null
  expiresAt: string
  categories: { id: string; name: string }[]
  items: SharedItem[]
}

/** Ticks made here that the server has not confirmed: item id to the state it should have. */
export type PendingChecks = Record<string, boolean>

export interface SavedSharedList {
  list: SharedList | null
  pending: PendingChecks
}

/** The link is dead: expired, turned off, or never one. The only failure that is final. */
export class DeadLinkError extends Error {}

const REQUEST_TIMEOUT_MS = 10_000

/**
 * Reads the list, sending any unconfirmed ticks first. The server answers both with the list
 * as it now stands, so one round trip covers "tell it" and "what changed meanwhile".
 *
 * `fetch` and not the app's axios instance: its interceptor answers a 401 by refreshing the
 * session or redirecting to /login, neither of which means anything to somebody without one.
 */
export async function syncSharedList(token: string, pending: PendingChecks): Promise<SharedList> {
  const checks = Object.entries(pending).map(([id, isBought]) => ({ id, isBought }))
  const base = `${env.isDev ? '' : env.API_BASE_URL}/api/shared-list`
  const headers = { Authorization: `Bearer ${token}` }
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS)

  const response =
    checks.length === 0
      ? await fetch(base, { headers, signal })
      : await fetch(`${base}/checks`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ checks }),
          signal,
        })

  if (response.status === 404) throw new DeadLinkError()
  if (!response.ok) throw new Error(`Shared list answered HTTP ${response.status}`)
  return (await response.json()) as SharedList
}

/** What is left to confirm after `sent` was accepted: anything ticked again since stays. */
export function withoutConfirmed(pending: PendingChecks, sent: PendingChecks): PendingChecks {
  return Object.fromEntries(Object.entries(pending).filter(([id, state]) => sent[id] !== state))
}

/** The list as the person holding the phone should see it: the server's, plus their ticks. */
export function withPending(items: SharedItem[], pending: PendingChecks): SharedItem[] {
  return items.map(item => (item.id in pending ? { ...item, isBought: pending[item.id] } : item))
}

type SavedByToken = Record<string, SavedSharedList>

const EMPTY: SavedSharedList = { list: null, pending: {} }

/** Every saved list whose link could still work. The rest are somebody else's groceries. */
function readSaved(): SavedByToken {
  const saved = storage.getItem<SavedByToken>(STORAGE_KEYS.SHARED_LISTS, {})
  return Object.fromEntries(
    Object.entries(saved).filter(([, { list }]) => !list || Date.parse(list.expiresAt) > Date.now())
  )
}

export function loadSaved(token: string): SavedSharedList {
  return readSaved()[token] ?? EMPTY
}

export function saveSharedList(token: string, saved: SavedSharedList): void {
  storage.setItem(STORAGE_KEYS.SHARED_LISTS, { ...readSaved(), [token]: saved })
}

export function forgetSharedList(token: string): void {
  const rest = readSaved()
  delete rest[token]
  storage.setItem(STORAGE_KEYS.SHARED_LISTS, rest)
}
