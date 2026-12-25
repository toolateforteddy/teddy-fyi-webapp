import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DeadLinkError,
  forgetSharedList,
  loadSaved,
  saveSharedList,
  syncSharedList,
  withoutConfirmed,
  withPending,
} from '../sharedList'
import type { SavedSharedList } from '../sharedList'

/** How often an open page asks what changed. A poll, because the live stream needs an account. */
export const POLL_MS = 10_000

/**
 * One check-off link, kept usable without signal.
 *
 * A tick lands in local storage before anything is sent, and stays there until the server
 * confirms it, so a reload, a dead phone battery or a basement supermarket loses nothing.
 * Every sync sends whatever is unconfirmed, which makes the poll the retry loop as well.
 */
export function useSharedList(token: string) {
  const [saved, setSaved] = useState<SavedSharedList>(() => loadSaved(token))
  const [isDead, setIsDead] = useState(false)
  const [isStale, setIsStale] = useState(false)

  // The truth between renders: a sync that finishes has to merge into ticks made while it
  // was in flight, not into the ones that were there when it started.
  const savedRef = useRef(saved)
  const syncing = useRef(false)
  const dead = useRef(false)

  const update = useCallback(
    (next: SavedSharedList) => {
      savedRef.current = next
      saveSharedList(token, next)
      setSaved(next)
    },
    [token]
  )

  const sync = useCallback(async () => {
    // One at a time, so an older answer can never land on top of a newer one. A tick made
    // meanwhile is picked up by the loop below rather than by a second request.
    if (syncing.current || dead.current) return
    syncing.current = true
    try {
      let sent
      do {
        sent = savedRef.current.pending
        const list = await syncSharedList(token, sent)
        update({ list, pending: withoutConfirmed(savedRef.current.pending, sent) })
        setIsStale(false)
      } while (Object.keys(savedRef.current.pending).length > 0)
    } catch (err) {
      if (err instanceof DeadLinkError) {
        dead.current = true
        forgetSharedList(token)
        setIsDead(true)
      } else {
        setIsStale(true)
      }
    } finally {
      syncing.current = false
    }
  }, [token, update])

  useEffect(() => {
    const syncIfVisible = () => {
      if (document.visibilityState === 'visible') void sync()
    }
    syncIfVisible()
    const timer = setInterval(syncIfVisible, POLL_MS)
    document.addEventListener('visibilitychange', syncIfVisible)
    window.addEventListener('online', syncIfVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', syncIfVisible)
      window.removeEventListener('online', syncIfVisible)
    }
  }, [sync])

  const setBought = useCallback(
    (id: string, isBought: boolean) => {
      const current = savedRef.current
      update({ ...current, pending: { ...current.pending, [id]: isBought } })
      void sync()
    },
    [sync, update]
  )

  return {
    list: saved.list,
    items: withPending(saved.list?.items ?? [], saved.pending),
    unsent: Object.keys(saved.pending).length,
    isDead,
    /** The last attempt to reach the server failed; what is on screen may be out of date. */
    isStale,
    setBought,
  }
}
