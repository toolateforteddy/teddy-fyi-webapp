import { Check } from 'lucide-react'
import { inSlot, useShellSlots } from '@/features/dashboard/context/shellSlots'

/** How many items are left, at the end of the top bar. Nothing is drawn without a bar to put it in. */
export function HeaderCount({ count, label, doneLabel }: { count: number; label: string; doneLabel?: string }) {
  const { count: slot } = useShellSlots()

  return inSlot(
    slot,
    count === 0 && doneLabel ? (
      <Check role="img" aria-label={doneLabel} className="w-5 h-5 stroke-[3.5]" />
    ) : (
      <span className="tabular-nums">
        {count}
        <span className="sr-only"> {label}</span>
      </span>
    ),
    null
  )
}
