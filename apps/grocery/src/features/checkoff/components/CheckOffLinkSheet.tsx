import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy, Link2, ListChecks, Loader2, Share2, X } from 'lucide-react'
import api from '@/lib/axios'
import { apiErrorMessage } from '@/lib/apiError'
import { cn } from '@/utils/cn'
import type { Store } from '@/types/grocery'

/** A live link, as `/api/lists/shares` describes it. */
interface CheckOffLink {
  id: string
  token: string
  storeId: string | null
  expiresAt: string
}

const DURATIONS = [
  { hours: 4, label: '4 hours' },
  { hours: 24, label: '24 hours' },
  { hours: 72, label: '3 days' },
  { hours: 168, label: '1 week' },
]

const COPIED_CONFIRMATION_MS = 2000
const OFFLINE_MESSAGE = 'Could not reach the server. Check your connection and try again.'

/**
 * On this origin rather than the `url` the API also returns, for the reason `inviteLinkFor`
 * gives: this bundle serves the page, so it cannot be wrong about where that is.
 */
function urlFor(link: CheckOffLink): string {
  return `${window.location.origin}/shop#${link.token}`
}

/** The date, not the weekday: a one-week link ends on the weekday it was made. */
function endsAt(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

interface CheckOffLinkSheetProps {
  isOpen: boolean
  onClose: () => void
  listId: string
  /** The list's live stores, in order. */
  stores: Store[]
}

/**
 * Makes a link anybody can check this list off with, and lists the ones that are on.
 *
 * Separate from ShareListSheet because it is a different promise: that one makes somebody a
 * member for good, this one lends the list out for a while. Making a link and sending it are
 * two taps, since a browser only opens its share sheet straight from one.
 */
export function CheckOffLinkSheet({ isOpen, onClose, listId, stores }: CheckOffLinkSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) dialog.showModal()
    if (!isOpen && dialog.open) dialog.close()
  }, [isOpen])

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label="Check-off link"
      className="app-frame fixed top-auto bottom-0 left-1/2 -translate-x-1/2 max-h-[85dvh] overflow-y-auto overscroll-contain bg-surface-tile border-t border-line rounded-t-2xl z-50 px-4 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))] shadow-2xl backdrop:bg-scrim/60 backdrop:backdrop-blur-sm animate-in slide-in-from-bottom duration-250 ease-out focus:outline-none"
    >
      <div className="flex items-center justify-between mb-4 border-b border-line pb-3">
        <div className="flex items-center gap-1.5">
          <ListChecks className="w-4 h-4 text-primary" />
          <h3 className="font-semibold text-text-primary">Check-off link</h3>
        </div>
        <button onClick={onClose} aria-label="Close" className="p-1 text-text-muted hover:text-text-primary rounded-md cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </div>

      {isOpen && <CheckOffLinks key={listId} listId={listId} stores={stores} />}
    </dialog>
  )
}

/** Mounted afresh each time the sheet opens, which is what starts it from a clean state. */
function CheckOffLinks({ listId, stores }: Pick<CheckOffLinkSheetProps, 'listId' | 'stores'>) {
  const [links, setLinks] = useState<CheckOffLink[]>([])
  const [storeId, setStoreId] = useState<string | null>(null)
  const [hours, setHours] = useState(24)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api
      .get<{ shares: CheckOffLink[] }>('/api/lists/shares', { params: { listId } })
      .then(response => {
        if (!cancelled) setLinks(response.data.shares)
      })
      .catch(err => {
        if (!cancelled) setError(apiErrorMessage(err, OFFLINE_MESSAGE))
      })
    return () => {
      cancelled = true
    }
  }, [listId])

  useEffect(() => {
    if (!copiedId) return
    const timer = setTimeout(() => setCopiedId(null), COPIED_CONFIRMATION_MS)
    return () => clearTimeout(timer)
  }, [copiedId])

  const run = useCallback(async (work: () => Promise<void>) => {
    setIsBusy(true)
    setError(null)
    try {
      await work()
    } catch (err) {
      setError(apiErrorMessage(err, OFFLINE_MESSAGE))
    } finally {
      setIsBusy(false)
    }
  }, [])

  const create = () =>
    run(async () => {
      const { data } = await api.post<CheckOffLink>('/api/lists/shares', { listId, storeId, ttlHours: hours })
      setLinks(prev => [data, ...prev])
    })

  const turnOff = (link: CheckOffLink) =>
    run(async () => {
      await api.delete(`/api/lists/shares/${link.id}`)
      setLinks(prev => prev.filter(other => other.id !== link.id))
    })

  const copy = async (link: CheckOffLink) => {
    try {
      await navigator.clipboard.writeText(urlFor(link))
      setCopiedId(link.id)
    } catch (err) {
      console.error('Clipboard write refused:', err)
      setError('This browser would not let the app copy the link.')
    }
  }

  const send = async (link: CheckOffLink) => {
    if (!navigator.share) return copy(link)
    try {
      await navigator.share({ title: 'Grocery list', url: urlFor(link) })
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') await copy(link)
    }
  }

  const storeName = (id: string | null) =>
    id === null ? 'Whole list' : (stores.find(store => store.id === id)?.name ?? 'One store')

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-muted">
        Anyone with the link can see this list and check things off, without signing in.
      </p>

      {stores.length > 0 && (
        <Choices
          label="What to share"
          options={[{ value: null, label: 'Whole list' }, ...stores.map(s => ({ value: s.id, label: s.name }))]}
          selected={storeId}
          onSelect={setStoreId}
        />
      )}
      <Choices
        label="How long it works"
        options={DURATIONS.map(d => ({ value: d.hours, label: d.label }))}
        selected={hours}
        onSelect={setHours}
      />

      <button
        onClick={create}
        disabled={isBusy}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-primary hover:bg-primary-hover text-on-primary font-semibold rounded-lg text-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50"
      >
        {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
        Create link
      </button>

      {error && <p role="alert" className="text-xs text-danger text-center">{error}</p>}

      {links.length > 0 && (
        <ul aria-label="Links that are on" className="space-y-2 pt-4 border-t border-line">
          {links.map(link => (
            <li key={link.id} className="rounded-xl border border-line bg-inset p-3 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-text-primary truncate">{storeName(link.storeId)}</span>
                <span className="text-xs text-text-muted shrink-0">Until {endsAt(link.expiresAt)}</span>
              </div>
              <div className="flex gap-2">
                <LinkButton onClick={() => send(link)}>
                  <Share2 className="w-4 h-4" />
                  Send
                </LinkButton>
                <LinkButton onClick={() => copy(link)}>
                  {copiedId === link.id ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                  {copiedId === link.id ? 'Copied' : 'Copy'}
                </LinkButton>
                <LinkButton onClick={() => turnOff(link)} disabled={isBusy}>
                  Turn off
                </LinkButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function LinkButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-surface-raised border border-line hover:border-line-strong rounded-lg text-xs font-semibold text-text-primary cursor-pointer disabled:opacity-50"
    >
      {children}
    </button>
  )
}

function Choices<T extends string | number | null>({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string
  options: { value: T; label: string }[]
  selected: T
  onSelect: (value: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(option => (
        <button
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={option.value === selected}
          onClick={() => onSelect(option.value)}
          className={cn(
            'px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer',
            option.value === selected
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface-tile border-line text-text-muted hover:text-text-primary'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default CheckOffLinkSheet
