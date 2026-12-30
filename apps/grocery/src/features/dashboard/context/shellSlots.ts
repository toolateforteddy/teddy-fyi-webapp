import { createContext, useContext } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'

/**
 * The places in the shell's bars a screen may fill: the header's title and count, and
 * the button at the end of the bottom bar.
 *
 * What belongs there is the screen's own business -- which store Shopping is in, what
 * Finish trip does -- and the bars are the shell's, so the shell hands down the elements
 * and the screen portals into them. A slot is null when the current layout has no room
 * for it; the side rail, for one, has no action slot.
 */
export interface ShellSlots {
  title: HTMLElement | null
  count: HTMLElement | null
  action: HTMLElement | null
}

const NO_SLOTS: ShellSlots = { title: null, count: null, action: null }

export const ShellSlotsContext = createContext<ShellSlots>(NO_SLOTS)

export function useShellSlots(): ShellSlots {
  return useContext(ShellSlotsContext)
}

/** `children` in `slot`, or `fallback` where the screen itself is when there is no slot. */
export function inSlot(slot: HTMLElement | null, children: ReactNode, fallback: ReactNode = children): ReactNode {
  return slot ? createPortal(children, slot) : fallback
}
