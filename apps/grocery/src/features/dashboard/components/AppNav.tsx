import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { Ref } from 'react'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
}

interface AppNavProps {
  items: NavItem[]
  currentPath: string
}

/**
 * The thumb-reachable bar for portrait: the names of the three screens, and at the end the
 * one thing the current screen does, which that screen fills in through `actionRef`.
 */
export function BottomNav({ items, currentPath, actionRef }: AppNavProps & { actionRef: Ref<HTMLDivElement> }) {
  return (
    <nav
      aria-label="Primary"
      className="app-chrome shrink-0 z-40 bg-canvas border-t border-line min-h-[68px] pl-5 pr-4 pb-[env(safe-area-inset-bottom)] flex items-center justify-between gap-3"
    >
      <div className="flex gap-5 min-w-0">
        {items.map(item => {
          const isActive = currentPath === item.path
          return (
            <Link
              key={item.path}
              to={item.path}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'h-12 flex items-center text-base font-semibold underline-offset-[7px] decoration-[3px]',
                isActive ? 'text-text-primary underline' : 'text-text-muted no-underline'
              )}
            >
              {item.label}
            </Link>
          )
        })}
      </div>
      <div ref={actionRef} className="shrink-0" />
    </nav>
  )
}

/**
 * The vertical strip used when the viewport is too short for a bar to be worth 68px of
 * height -- a phone in landscape -- and on anything tablet-sized or larger. `labelled`
 * sets the names beside the icons rather than under them: false on the landscape phone,
 * where the scarce dimension is width, and true on a tablet.
 */
export function NavRail({ items, currentPath, labelled }: AppNavProps & { labelled: boolean }) {
  return (
    <nav
      aria-label="Primary"
      className={cn(
        // The rail owns the left safe-area inset, since in landscape that is where the
        // notch sits.
        'app-chrome shrink-0 z-40 bg-canvas border-r border-line flex flex-col gap-1 pl-[env(safe-area-inset-left)] py-2',
        labelled ? 'w-44 items-stretch px-2 pt-3' : 'w-[4.5rem] items-center justify-center'
      )}
    >
      {items.map(item => {
        const Icon = item.icon
        const isActive = currentPath === item.path

        return (
          <Link
            key={item.path}
            to={item.path}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex items-center rounded-lg no-underline cursor-pointer',
              labelled ? 'gap-3 h-12 px-3 text-base' : 'flex-col justify-center w-16 h-12 text-xs',
              isActive ? 'bg-primary text-on-primary font-semibold' : 'text-text-muted font-medium hover:bg-surface-hover'
            )}
          >
            <Icon className="w-5 h-5 shrink-0" />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
