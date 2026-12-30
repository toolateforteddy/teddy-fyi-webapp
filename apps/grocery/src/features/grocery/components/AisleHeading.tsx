import { ChevronRight } from 'lucide-react'

interface AisleHeadingProps {
  name: string
  count: number
  isOpen: boolean
  onToggle: () => void
}

/**
 * The heading over one aisle: its name in the display face on a heavy rule, which is the
 * only thing on a list that is not an item, so it needs no box, colour or icon to say so.
 * Tapping it folds the aisle; the count and the chevron show once it is folded, when the
 * items are no longer there to be counted.
 */
export function AisleHeading({ name, count, isOpen, onToggle }: AisleHeadingProps) {
  return (
    <h2>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full h-9 flex items-center gap-2 border-b-[3px] border-text-primary text-left text-text-primary cursor-pointer"
      >
        <span className="flex-1 min-w-0 truncate font-display text-[23px] font-bold">{name}</span>
        {!isOpen && (
          <span aria-hidden="true" className="flex items-center gap-1.5 text-lg font-semibold">
            {count}
            <ChevronRight className="w-5 h-5" />
          </span>
        )}
      </button>
    </h2>
  )
}
