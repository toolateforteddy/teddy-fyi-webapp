import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { Store } from '@/types/grocery'
import { cn } from '@/utils/cn'

interface StoreMenuProps {
  stores: Store[]
  selected: Store
  onSelect: (storeId: string) => void
}

/** Shopping's title: the store you are standing in, and the menu for moving to another. */
export function StoreMenu({ stores, selected, onSelect }: StoreMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 min-w-0 max-w-full min-h-11 cursor-pointer"
      >
        <h1 className="min-w-0 truncate font-display text-[28px] leading-tight font-bold">{selected.name}</h1>
        <ChevronDown className={cn('w-5 h-5 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Stores"
          className="absolute left-0 top-full mt-1 w-64 max-w-[calc(100vw-2rem)] max-h-[60dvh] overflow-y-auto bg-surface-tile border border-line rounded-xl shadow-[var(--shadow-dialog)] z-50 py-1"
        >
          {stores.map(store => (
            <button
              key={store.id}
              type="button"
              role="menuitemradio"
              aria-checked={store.id === selected.id}
              onClick={() => {
                onSelect(store.id)
                setOpen(false)
              }}
              className="w-full h-11 px-3 flex items-center gap-2.5 text-left text-sm text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              <span className="flex-1 truncate">{store.name}</span>
              {store.id === selected.id && <Check className="w-4 h-4 shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
