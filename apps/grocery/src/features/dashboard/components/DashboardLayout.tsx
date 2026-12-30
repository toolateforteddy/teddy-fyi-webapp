import { useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { 
  ShoppingBag, 
  Calendar, 
  CheckSquare, 
  Settings as SettingsIcon, 
  RefreshCw, 
  CheckCircle2,
  AlertCircle,
  Loader2,
  WifiOff,
  UploadCloud
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { getSyncedTimeString } from '@/utils/date'
import { useAppLayout } from '@/hooks/useAppLayout'
import { GroceryProvider, useGrocery, type SyncStatus } from '@/features/grocery/context/GroceryContext'
import { BottomNav, NavRail, type NavItem } from './AppNav'
import { ShellSlotsContext } from '../context/shellSlots'
import { ShareListSheet } from './ShareListSheet'
import { CheckOffLinkSheet } from '@/features/checkoff/components/CheckOffLinkSheet'
import { ListMenu } from './ListMenu'
import { JoinListSheet } from './JoinListSheet'
import { UpdateBanner } from '@/features/pwa/components/UpdateBanner'
import { InstallBanner } from '@/features/pwa/components/InstallBanner'
import { BootstrapFailure } from './BootstrapFailure'
import { ListSetupSheet } from '@/features/grocery/components/ListSetupSheet'
import { ListSetupContext } from '@/features/grocery/context/ListSetupContext'
import {
  hasOfferedListSetup,
  listSetupNeeds,
  markListSetupOffered,
} from '@/features/grocery/utils/listSetup'

/**
 * How long the shell waits, with no sync running, before offering to set up a list
 * that has no stores or no categories. A list opened from local storage is shown
 * before the launch sync has even started; this is what keeps the sheet from
 * asking about a list whose stores are on their way down.
 */
export const LIST_SETUP_SETTLE_MS = 1500

/**
 * What the sync icon says, in each of the five states.
 *
 * The two states beyond synced/syncing/stale are the ones a shopper in a basement
 * aisle actually needs. `offline` says the changes are safe and says why they have
 * not gone up; `pending` says the same changes are not going up *despite* a network,
 * which is the only one of the five worth investigating. Collapsing them back into
 * one amber dot is what made "no signal" and "idle tab" look identical.
 */
function describeSync(status: SyncStatus, pendingCount: number) {
  const changes = `${pendingCount} ${pendingCount === 1 ? 'change' : 'changes'}`

  switch (status) {
    case 'syncing':
      return {
        Icon: RefreshCw,
        tone: 'text-primary',
        spin: true,
        label: 'Syncing...',
        detail: null,
        showDot: false,
      }
    case 'offline':
      return {
        Icon: WifiOff,
        tone: 'text-warning',
        spin: false,
        label: 'Offline',
        detail:
          pendingCount > 0
            ? `${changes} will send when you are back online.`
            : 'Everything here is saved on this device.',
        showDot: true,
      }
    case 'pending':
      return {
        Icon: UploadCloud,
        tone: 'text-pending',
        spin: false,
        label: `${changes} to send`,
        detail: 'Sending shortly. Tap to send them now.',
        showDot: true,
      }
    case 'stale':
      return {
        Icon: AlertCircle,
        tone: 'text-pending',
        spin: false,
        label: 'Stale state',
        detail: 'Nothing has come down from the server in a while.',
        showDot: true,
      }
    case 'synced':
    default:
      return {
        Icon: CheckCircle2,
        tone: 'text-success',
        spin: false,
        label: 'Synced',
        detail: null,
        showDot: false,
      }
  }
}

const SETTINGS_NAV_ITEM: NavItem = { path: '/settings', label: 'Settings', icon: SettingsIcon }

function DashboardContent() {
  const location = useLocation()
  const currentPath = location.pathname
  const { nav: navPlacement, compact, railLabels, wide } = useAppLayout()

  const {
    setActiveListId,
    activeList,
    isAwaitingJoinedList,
    items,
    setItems,
    lists,
    setLists,
    listMembers,
    setListMembers,
    stores,
    setStores,
    categories,
    setCategories,
    itemStoreInfos,
    setItemStoreInfos,
    syncStatus,
    isSyncing,
    pendingCount,
    lastSyncedAt,
    handleManualSync,
    bootstrapState,
    retryBootstrap
  } = useGrocery()

  const [showSyncTooltip, setShowSyncTooltip] = useState(false)
  // Elements the current screen fills in; see ShellSlotsContext.
  const [titleSlot, setTitleSlot] = useState<HTMLElement | null>(null)
  const [countSlot, setCountSlot] = useState<HTMLElement | null>(null)
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null)
  const slots = useMemo(
    () => ({ title: titleSlot, count: countSlot, action: actionSlot }),
    [titleSlot, countSlot, actionSlot]
  )
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isCheckOffOpen, setIsCheckOffOpen] = useState(false)
  const [isJoinOpen, setIsJoinOpen] = useState(false)
  const [isSetupOpen, setIsSetupOpen] = useState(false)

  // Offer setup once per list, when the list is settled and still missing stores or
  // categories. Every input is in the deps so the timer restarts whenever a sync
  // starts or rows arrive; only a quiet stretch with the list still empty opens it.
  const activeListIdForSetup = activeList?.id
  useEffect(() => {
    if (!activeListIdForSetup || bootstrapState !== 'ready' || isAwaitingJoinedList || isSyncing) return
    if (hasOfferedListSetup(activeListIdForSetup)) return
    const { needsStores, needsCategories } = listSetupNeeds(activeListIdForSetup, stores, categories)
    if (!needsStores && !needsCategories) return

    const timer = setTimeout(() => {
      markListSetupOffered(activeListIdForSetup)
      setIsSetupOpen(true)
    }, LIST_SETUP_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [activeListIdForSetup, bootstrapState, isAwaitingJoinedList, isSyncing, stores, categories])

  const sync = describeSync(syncStatus, pendingCount)
  const openListSetup = () => setIsSetupOpen(true)

  // No list to render. Which of the three screens that is, is the whole of what
  // `bootstrapState` and `isAwaitingJoinedList` decide -- and both are bounded by a
  // timeout, so the spinners below are bounded by construction. Gating the spinner on
  // `!activeList` alone is what used to make it permanent: every way the first sync
  // could end without a list ended here, with nothing scheduled to clear it.
  if (!activeList) {
    // The update notice rides along on all three of these. A device that cannot get
    // past this screen is the device most likely to be stuck on a bundle a deploy has
    // already fixed, and it was the one place in the app that could not be told so --
    // the banner lived only past this return. There is no nav here to clear, so it
    // floats a nav's height higher than it does on the list; on a screen holding one
    // centred spinner that costs nothing.
    if (isAwaitingJoinedList) {
      return (
        <div className="h-dvh bg-canvas text-text-primary flex justify-center items-center font-sans antialiased">
          <div className="app-frame app-shell h-dvh bg-canvas flex flex-col items-center justify-center border-x border-line-faint shadow-[var(--shadow-frame)] space-y-4">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <span className="text-xs text-text-muted font-medium animate-pulse">
              Opening the shared list...
            </span>
          </div>
          <UpdateBanner />
        </div>
      )
    }
    if (bootstrapState !== 'loading') {
      return (
        <>
          <BootstrapFailure onRetry={retryBootstrap} />
          <UpdateBanner />
        </>
      )
    }
    return (
      <div className="h-dvh bg-canvas text-text-primary flex justify-center items-center font-sans antialiased">
        <div className="app-frame app-shell h-dvh bg-canvas flex flex-col items-center justify-center border-x border-line-faint shadow-[var(--shadow-frame)] space-y-4">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <span className="text-xs text-text-muted font-medium animate-pulse">
            Initializing your lists...
          </span>
        </div>
        <UpdateBanner />
      </div>
    )
  }

  const checkOffStores = stores
    .filter(store => store.listId === activeList.id && !store.is_deleted)
    .sort((a, b) => a.position - b.position)

  const navItems: NavItem[] = [
    {
      path: '/',
      label: 'Need',
      icon: ShoppingBag,
    },
    {
      path: '/planning',
      label: 'Planning',
      icon: Calendar,
    },
    {
      path: '/shopping',
      label: 'Shopping',
      icon: CheckSquare,
    },
  ]

  // Shopping is about one store, so its title is the store. Every other screen's is the list.
  const isTitledByStore = currentPath === '/shopping' && checkOffStores.length > 0

  return (
    <div className="h-dvh overflow-hidden bg-canvas text-text-primary flex justify-center font-sans antialiased selection:bg-primary selection:text-on-primary">
      {/* App frame. Fixed to the viewport height with its own internal scroller,
          so overscroll stays inside the list instead of dragging the shell. */}
      <div
        data-nav={navPlacement}
        className={cn(
          "app-frame app-shell h-dvh bg-canvas flex relative overflow-hidden border-x border-line-faint shadow-[var(--shadow-frame)]",
          "pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]",
          navPlacement === 'rail' ? "flex-row" : "flex-col"
        )}
      >

        {/* Navigation rail (short/landscape viewports, and anything tablet-sized) */}
        {navPlacement === 'rail' && (
          <NavRail items={[...navItems, SETTINGS_NAV_ITEM]} currentPath={currentPath} labelled={railLabels} />
        )}

        {/* Header + content column */}
        <div className="flex flex-col flex-1 min-w-0 min-h-0">

        {/* Top App Bar. Padded for the status bar, which the page sits under in
            standalone mode (apple-mobile-web-app-status-bar-style). */}
        <header
          className={cn(
            "app-chrome bag-mouth relative shrink-0 z-40 bg-header text-on-header flex items-center justify-between gap-2 pl-5 pr-3 pt-[env(safe-area-inset-top)] box-content",
            compact ? "h-12" : "h-16"
          )}
        >
          {/* The title is a menu either way: of lists, or of stores. */}
          {isTitledByStore ? (
            <div ref={setTitleSlot} className="min-w-0 flex-1" />
          ) : (
            <ListMenu
              onShare={() => setIsShareOpen(true)}
              onCheckOffLink={() => setIsCheckOffOpen(true)}
              onJoin={() => setIsJoinOpen(true)}
            />
          )}

          {/* The count, sync feedback, and Settings, which has no name in the bottom bar */}
          <div className="flex items-center shrink-0 text-on-header-muted">
            <div ref={setCountSlot} className="px-2 text-base font-semibold" />
            {/* Sync Status Button */}
            <div className="relative">
              <button
                // Wrapped so the click event is not taken for sync options.
                onClick={() => { void handleManualSync() }}
                onMouseEnter={() => setShowSyncTooltip(true)}
                onMouseLeave={() => setShowSyncTooltip(false)}
                onClickCapture={() => setShowSyncTooltip(!showSyncTooltip)}
                className="w-10 h-11 grid place-items-center cursor-pointer relative"
                aria-label={`Sync status: ${sync.label}`}
                title={sync.label}
              >
                <sync.Icon
                  className={cn(
                    'w-5 h-5 transition-all duration-700',
                    sync.spin && 'animate-spin'
                  )}
                />
                {sync.showDot && (
                  <span className="absolute top-2 right-1.5 w-2 h-2 rounded-full bg-on-header" />
                )}
              </button>

              {showSyncTooltip && (
                <div className="absolute right-0 mt-2 w-52 bg-surface-tile border border-line p-2.5 rounded-lg shadow-lg z-50 text-xs text-text-muted animate-in fade-in duration-100">
                  <div className="flex items-center gap-1.5 mb-1">
                    <sync.Icon className={cn('w-3.5 h-3.5 shrink-0', sync.tone, sync.spin && 'animate-spin')} />
                    <span className={cn('font-semibold', sync.tone)}>{sync.label}</span>
                  </div>
                  {sync.detail && <p className="mb-1">{sync.detail}</p>}
                  <p>Last synced: {getSyncedTimeString(lastSyncedAt)}</p>
                </div>
              )}
            </div>
            {navPlacement === 'bottom' && (
              <Link
                to={SETTINGS_NAV_ITEM.path}
                aria-label={SETTINGS_NAV_ITEM.label}
                aria-current={currentPath === SETTINGS_NAV_ITEM.path ? 'page' : undefined}
                className={cn(
                  'w-10 h-11 grid place-items-center',
                  currentPath === SETTINGS_NAV_ITEM.path && 'text-on-header'
                )}
              >
                <SettingsIcon className="w-5 h-5" />
              </Link>
            )}
          </div>
        </header>

        {/* Primary Page Outlet -- the one scroll container in the shell. */}
        <main
          className={cn(
            'app-scroll app-content flex flex-col flex-1 min-h-0 pt-4 pb-4 scroll-smooth',
            wide ? 'px-6' : 'px-5'
          )}
        >
          <ShellSlotsContext.Provider value={slots}>
          <ListSetupContext.Provider value={openListSetup}>
          <Outlet context={{ 
            activeListId: activeList.id, 
            setActiveListId, 
            handleManualSync, 
            syncStatus, 
            items, 
            setItems, 
            lists, 
            setLists, 
            listMembers,
            setListMembers,
            stores, 
            setStores, 
            categories, 
            setCategories, 
            itemStoreInfos, 
            setItemStoreInfos 
          }} />
          </ListSetupContext.Provider>
          </ShellSlotsContext.Provider>
        </main>

        </div>{/* /header + content column */}

        {/* Bottom Navigation Bar (portrait / tall viewports) */}
        {navPlacement === 'bottom' && (
          <BottomNav items={navItems} currentPath={currentPath} actionRef={setActionSlot} />
        )}

        {/* Inside the frame, like the FAB in NeedPhase and for the same reason: it
            is fixed, but it reads --app-frame-width and --app-nav-height, and those
            resolve correctly only for a descendant -- data-nav="rail" above sets the
            nav height to 0 on this element. */}
        <UpdateBanner />
        <InstallBanner />

      </div>

      <ShareListSheet
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        activeListId={activeList.id}
      />

      <CheckOffLinkSheet
        isOpen={isCheckOffOpen}
        onClose={() => setIsCheckOffOpen(false)}
        listId={activeList.id}
        stores={checkOffStores}
      />

      <JoinListSheet
        isOpen={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
      />

      <ListSetupSheet
        isOpen={isSetupOpen}
        onClose={() => setIsSetupOpen(false)}
        listId={activeList.id}
        listName={activeList.name}
      />
    </div>
  )
}

export function DashboardLayout() {
  return (
    <GroceryProvider>
      <DashboardContent />
    </GroceryProvider>
  )
}
