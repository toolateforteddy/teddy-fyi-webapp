import { memo } from 'react'
import { Check } from 'lucide-react'
import type { GroceryItem } from '@/types/grocery'
import { cn } from '@/utils/cn'

interface ShoppingItemTileProps {
  item: GroceryItem
  /** The stores an off-mapping item is usually bought at, for the "Not usually here" tray. */
  usuallyAt?: string
  onToggle: (itemId: string) => void
}

/**
 * One item on the Shopping screen: a ruled row that is all tap target. A bought item stays
 * where it was and gets a tick, so nothing moves under the next tap.
 *
 * Memoised for the same reason as the Need screen's GroceryItemTile: ticking one item off
 * changes one row, and with a stable `onToggle` and an unchanged row keeping its identity,
 * only that tile re-renders rather than every tile in every aisle.
 */
export const ShoppingItemTile = memo(function ShoppingItemTile({ item, usuallyAt, onToggle }: ShoppingItemTileProps) {
  const note = usuallyAt ? `Usually ${usuallyAt}` : item.isBought && item.boughtViaLink ? 'via shared link' : null

  return (
    <button
      type="button"
      onClick={() => onToggle(item.id)}
      aria-pressed={item.isBought}
      className="min-w-0 min-h-11 py-1.5 flex items-center gap-2 border-b border-line text-left cursor-pointer active:bg-surface-hover"
    >
      <span className="flex-1 min-w-0">
        <span
          className={cn(
            'block text-lg leading-tight font-medium break-words line-clamp-2',
            item.isBought ? 'text-text-faint' : 'text-text-primary'
          )}
        >
          {item.name}
        </span>
        {note && <span className="block text-xs text-text-muted truncate">{note}</span>}
      </span>
      {item.isBought ? (
        <Check aria-hidden="true" className="w-7 h-7 -my-1 shrink-0 stroke-[4] text-success" />
      ) : (
        item.quantity !== '1' && (
          <span className="shrink-0 text-lg font-semibold text-text-muted">{item.quantity}</span>
        )
      )}
    </button>
  )
})
