import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { flushSync } from 'react-dom'
import { useGrocery } from '@/features/grocery/context/GroceryContext'
import { MapPin, ChevronDown } from 'lucide-react'
import type { GroceryItem } from '@/types/grocery'
import { cn } from '@/utils/cn'
import { DEFAULT_STORES, DEFAULT_CATEGORIES } from '../config/constants'
import { storage } from '@/utils/storage'
import { STORAGE_KEYS } from '@/config/storageKeys'
import { mappedStoreIds, isOffMappingAtStore, addStoreMapping } from '../utils/storeMapping'
import { useGroceryStream } from '@/features/sync/hooks/useGroceryStream'
import { useOpenListSetup } from '../context/ListSetupContext'
import { inSlot, useShellSlots } from '@/features/dashboard/context/shellSlots'
import { AisleHeading } from './AisleHeading'
import { HeaderCount } from './HeaderCount'
import { ShoppingItemTile } from './ShoppingItemTile'
import { StoreMenu } from './StoreMenu'

/**
 * Runs a state update inside a View Transition when the browser supports one.
 *
 * React flushes state updates asynchronously, so passing a plain setState
 * callback to startViewTransition lets the DOM change *after* the browser has
 * taken its snapshot. Chrome tolerates this (you just lose the animation);
 * WebKit can leave the page visually stuck mid-transition. flushSync forces the
 * DOM to update inside the callback, which is what the API expects.
 */
function startTransitionSafely(update: () => void) {
  if (typeof document.startViewTransition !== 'function') {
    update()
    return
  }

  try {
    document.startViewTransition(() => {
      flushSync(update)
    })
  } catch (err) {
    console.error('[ViewTransition] Falling back to a plain update:', err)
    update()
  }
}

export function ShoppingPhase() {
  const {
    activeListId,
    items,
    setItems,
    stores,
    categories,
    itemStoreInfos,
    setItemStoreInfos,
    handleManualSync,
  } = useGrocery()
  const openListSetup = useOpenListSetup()
  const { title: titleSlot, action: actionSlot } = useShellSlots()

  // Aisles start open and fold for as long as this screen is up, as on Need.
  const [collapsedAisleIds, setCollapsedAisleIds] = useState<ReadonlySet<string>>(() => new Set())
  const toggleAisle = (aisleId: string) => {
    setCollapsedAisleIds(prev => {
      const next = new Set(prev)
      if (!next.delete(aisleId)) next.add(aisleId)
      return next
    })
  }

  const [rawSelectedStoreId, setSelectedStoreId] = useState<string | null>(() => {
    return storage.getItem<string | null>(STORAGE_KEYS.SELECTED_STORE_ID, null)
  })

  const [isConfirmTripOpen, setIsConfirmTripOpen] = useState(false)
  const [isOffMappingOpen, setIsOffMappingOpen] = useState(false)
  const confirmDialogRef = useRef<HTMLDialogElement>(null)

  // Which off-mapping purchases the shopper wants to keep. This starts empty on
  // every trip and is cleared again whenever the dialog opens: buying something
  // once at a store it is not mapped to is a one-off -- the expensive tub of
  // yoghurt you grabbed anyway -- and must not quietly become the mapping.
  const [mappingOptIns, setMappingOptIns] = useState<Record<string, boolean>>({})

  // Handle native confirmation dialog visibility
  useEffect(() => {
    const dialog = confirmDialogRef.current
    if (!dialog) return

    if (isConfirmTripOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else {
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [isConfirmTripOpen])

  // Memoize active stores
  const activeStores = useMemo(() => {
    const list = stores && stores.length > 0 ? stores : DEFAULT_STORES
    return [...list]
      .filter(s => s.listId === activeListId && !s.is_deleted)
      .sort((a, b) => a.position - b.position)
  }, [stores, activeListId])

  // A selected store can be deleted remotely, so treat a stale id as "no store
  // selected" during render rather than clearing it from an effect.
  const selectedStoreId =
    rawSelectedStoreId !== null && activeStores.some(s => s.id === rawSelectedStoreId)
      ? rawSelectedStoreId
      : null

  // Sync selectedStoreId with storage
  useEffect(() => {
    if (selectedStoreId === null) {
      storage.removeItem(STORAGE_KEYS.SELECTED_STORE_ID)
    } else {
      storage.setItem(STORAGE_KEYS.SELECTED_STORE_ID, selectedStoreId)
    }
  }, [selectedStoreId])

  // Real-time updates while actually shopping.
  //
  // This app has never polled, so until the stream existed a co-shopper's additions never
  // arrived here at all -- the list you walked in with was the list you walked out with
  // unless you happened to edit something yourself. Held open only for this page with a
  // store picked, which is the one stretch where a stale list is wrong in a way you notice;
  // the stream costs the server a slot per account.
  //
  // Everything the stream triggers is a sync the server has already asked for -- an
  // invalidation, or a reconnect after a gap nobody was listening through -- so it skips the
  // status pre-check, whose answer would only be yes. A reopen after the tab was hidden is
  // marked as such, so it is dropped when the app's own visibility sync has already run.
  useGroceryStream(selectedStoreId !== null, cause =>
    handleManualSync({ remoteChanged: true, resumed: cause === 'resume' })
  )


  // Memoize active categories
  const activeCategories = useMemo(() => {
    const list = categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES
    return list
      .filter(c => c.listId === activeListId && !c.is_deleted)
      .sort((a, b) => a.position - b.position)
  }, [categories, activeListId])

  // Toggle "Bought" state with View Transitions API. Stable, so the memoised tiles skip
  // re-rendering when it is another tile that was tapped.
  const toggleBought = useCallback((itemId: string) => {
    const performUpdate = () => {
      setItems(prev => prev.map(item => {
        if (item.id !== itemId) return item
        return {
          ...item,
          isBought: !item.isBought,
          boughtViaLink: false,
          sync_state: 'PENDING_UPDATE',
          version: item.version + 1
        }
      }))
    }

    startTransitionSafely(performUpdate)
  }, [setItems])

  // Clear in-cart items (Complete trip workflow)
  const handleCompleteTrip = () => {
    const storeId = selectedStoreId
    // Only the ticked ones. An off-mapping purchase left unticked archives exactly
    // like every other item and the mapping is untouched -- that is the default,
    // and it is what makes buying something here once safe.
    const optedIn = storeId === null ? [] : offMappingInCart.filter(item => mappingOptIns[item.id])

    const performArchive = () => {
      const boughtAt = Date.now()
      setItems(prev => prev.map(item => {
        // Only this list's cart. An archived row keeps whatever `isBought` it had before
        // this was fixed, and a cart on another list is that list's trip, so without both
        // checks every trip re-archived the whole purchase history of every list -- each
        // row's count went up again, and all of it was uploaded and fanned out to members.
        // Android's `markDoneForTrip` is the reference: same three conditions.
        if (item.isBought && item.isActive && item.listId === activeListId) {
          return {
            ...item,
            isBought: false,
            boughtViaLink: false,
            isActive: false,
            timesBought: (item.timesBought || 0) + 1,
            lastBoughtAt: boughtAt,
            sync_state: 'PENDING_UPDATE',
            version: item.version + 1
          }
        }
        return item
      }))

      if (storeId !== null && optedIn.length > 0) {
        setItemStoreInfos(prev =>
          optedIn.reduce((infos, item) => addStoreMapping(infos, item.id, storeId, activeListId), prev)
        )
      }

      setIsConfirmTripOpen(false)
      setMappingOptIns({})
    }

    startTransitionSafely(performArchive)
  }

  const openConfirmTrip = () => {
    setMappingOptIns({})
    setIsConfirmTripOpen(true)
  }

  // Filter items dynamically based on selected list & isolated store.
  //
  // An item this store is not mapped for stays out of the list until it is in the
  // cart. You reach it through the "Not usually here" tray below, and from the
  // moment it is checked it belongs on screen like anything else: so it can be
  // unchecked again, so it counts towards trip progress, and so completing the
  // trip can ask whether to map it.
  const activeItems = useMemo(() => {
    return items.filter(item => {
      if (item.listId !== activeListId || !item.isActive || item.is_deleted) {
        return false
      }
      if (selectedStoreId === null) {
        return true
      }
      if (!isOffMappingAtStore(itemStoreInfos, item.id, activeListId, selectedStoreId)) {
        return true
      }
      return item.isBought
    })
  }, [items, activeListId, selectedStoreId, itemStoreInfos])

  const selectedStore = activeStores.find(s => s.id === selectedStoreId)

  // The tray: everything the store filter is hiding, with the stores it is mapped
  // to, so "Fage -- usually Costco" is legible before you pick it up.
  const offMappingItems = useMemo(() => {
    if (selectedStoreId === null) return []
    return items
      .filter(item =>
        item.listId === activeListId &&
        item.isActive &&
        !item.is_deleted &&
        !item.isBought &&
        isOffMappingAtStore(itemStoreInfos, item.id, activeListId, selectedStoreId)
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(item => ({
        item,
        usuallyAt: mappedStoreIds(itemStoreInfos, item.id, activeListId)
          .map(id => activeStores.find(store => store.id === id)?.name)
          .filter((name): name is string => Boolean(name))
          .join(', ')
      }))
  }, [items, activeListId, selectedStoreId, itemStoreInfos, activeStores])

  const inCartItems = useMemo(() => activeItems.filter(item => item.isBought), [activeItems])

  // What the completion dialog asks about: things in the cart that this store is
  // not mapped for. Derived at completion time rather than tracked as you shop,
  // so unchecking something takes it back out of the question with no bookkeeping.
  const offMappingInCart =
    selectedStoreId === null
      ? []
      : inCartItems
          .filter(item => isOffMappingAtStore(itemStoreInfos, item.id, activeListId, selectedStoreId))
          .sort((a, b) => a.name.localeCompare(b.name))

  // Every item under its aisle, bought ones included: a tick leaves its row where it was.
  const aisles = useMemo(() => {
    const byName = (a: GroceryItem, b: GroceryItem) => a.name.localeCompare(b.name)
    const known = new Set(activeCategories.map(category => category.id))
    return [
      ...activeCategories.map(({ id, name }) => ({
        id,
        name,
        items: activeItems.filter(item => item.categoryId === id).sort(byName),
      })),
      {
        id: '-1',
        name: 'Uncategorized',
        items: activeItems.filter(item => !item.categoryId || !known.has(item.categoryId)).sort(byName),
      },
    ].filter(aisle => aisle.items.length > 0)
  }, [activeCategories, activeItems])

  return (
    <div className="flex-1 flex flex-col min-h-0 animate-in fade-in duration-200">
      {inSlot(
        titleSlot,
        selectedStore ? (
          <StoreMenu stores={activeStores} selected={selectedStore} onSelect={setSelectedStoreId} />
        ) : (
          <h1 className="font-display text-[28px] leading-tight font-bold">Shopping</h1>
        ),
        selectedStore && <StoreMenu stores={activeStores} selected={selectedStore} onSelect={setSelectedStoreId} />
      )}

      {/* Main Shopping Layout */}
      {activeStores.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 mt-12 animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-full bg-surface-tile border border-line flex items-center justify-center text-text-faint mb-4">
            <MapPin className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-semibold text-text-secondary mb-1">No stores yet</h3>
          <p className="text-sm text-text-muted max-w-[260px]">
            Shopping works one store at a time. Add the store you usually shop at to start.
          </p>
          {openListSetup && (
            <button
              type="button"
              onClick={openListSetup}
              className="mt-4 bg-primary hover:bg-primary-hover text-on-primary font-semibold rounded-lg py-2.5 px-4 text-xs transition-all active:scale-95 cursor-pointer"
            >
              Add a store
            </button>
          )}
        </div>
      ) : !selectedStoreId ? (
        <div role="group" aria-label="Store">
          {activeStores.map(store => (
            <button
              key={store.id}
              type="button"
              onClick={() => setSelectedStoreId(store.id)}
              className="w-full h-14 flex items-center border-b border-line text-left font-display text-[23px] font-bold text-text-primary active:bg-surface-hover cursor-pointer"
            >
              <span className="truncate">{store.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-3 flex-1">
          <HeaderCount
            count={activeItems.length - inCartItems.length}
            label="left to get"
            doneLabel={inCartItems.length > 0 ? 'Everything is in the cart' : undefined}
          />

          {aisles.map(({ id, name, items: aisleItems }) => {
            const isOpen = !collapsedAisleIds.has(id)
            return (
              <section key={id}>
                <AisleHeading
                  name={name}
                  count={aisleItems.filter(item => !item.isBought).length}
                  isOpen={isOpen}
                  onToggle={() => toggleAisle(id)}
                />
                {isOpen && (
                  <div className="tile-grid">
                    {aisleItems.map(item => (
                      <ShoppingItemTile key={item.id} item={item} onToggle={toggleBought} />
                    ))}
                  </div>
                )}
              </section>
            )
          })}

          {/* Things this store is not mapped for. Collapsed by default: the
              point of store isolation is a short list, and this is the escape
              hatch from it, not a second list. */}
          {offMappingItems.length > 0 && (
            <section>
              <button
                type="button"
                onClick={() => setIsOffMappingOpen(open => !open)}
                aria-expanded={isOffMappingOpen}
                className="w-full h-11 flex items-center justify-between border-b border-line text-left text-sm font-semibold text-text-muted cursor-pointer"
              >
                Not usually here ({offMappingItems.length})
                <ChevronDown className={cn('w-5 h-5 transition-transform duration-200', isOffMappingOpen && 'rotate-180')} />
              </button>

              {isOffMappingOpen && (
                <div className="tile-grid">
                  {offMappingItems.map(({ item, usuallyAt }) => (
                    <ShoppingItemTile key={item.id} item={item} usuallyAt={usuallyAt} onToggle={toggleBought} />
                  ))}
                </div>
              )}
            </section>
          )}

          {inCartItems.length > 0 && inSlot(
            actionSlot,
            <button
              type="button"
              onClick={openConfirmTrip}
              className="h-12 px-4 rounded-lg bg-primary text-on-primary text-base font-semibold whitespace-nowrap active:scale-95 transition-transform cursor-pointer"
            >
              Finish trip
            </button>,
            <div className="sticky -bottom-4 bg-canvas pt-2 pb-4 z-30">
              <button
                type="button"
                onClick={openConfirmTrip}
                className="w-full h-12 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-base font-semibold transition-colors cursor-pointer"
              >
                Finish trip
              </button>
            </div>
          )}
        </div>
      )}

      {/* Complete Trip Confirmation Native Dialog */}
      <dialog
        ref={confirmDialogRef}
        onClose={() => setIsConfirmTripOpen(false)}
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-32px)] max-w-sm bg-surface-tile border border-line p-6 rounded-2xl z-50 shadow-2xl backdrop:bg-scrim/75 backdrop:backdrop-blur-sm animate-in scale-in duration-200 focus:outline-none"
      >
        <h3 className="text-base font-bold text-text-primary mb-2">Call it a trip?</h3>
        <p className="text-xs text-text-muted mb-4">
          Everything in your cart gets checked off and filed away.
        </p>

        {offMappingInCart.length > 0 && (
          <div className="mb-6 space-y-2.5 rounded-xl border border-line bg-inset p-3">
            <p className="text-xs font-semibold text-text-muted">
              Buy at {selectedStore ? selectedStore.name : 'this store'} from now on
            </p>

            <div className="space-y-1.5 max-h-40 overflow-y-auto overscroll-contain">
              {offMappingInCart.map(item => (
                <label
                  key={item.id}
                  className="flex items-center gap-2.5 rounded-lg border border-line-faint bg-surface-tile px-3 py-2 cursor-pointer hover:border-line"
                >
                  <input
                    type="checkbox"
                    checked={mappingOptIns[item.id] === true}
                    onChange={e => {
                      const { checked } = e.target
                      setMappingOptIns(prev => ({ ...prev, [item.id]: checked }))
                    }}
                    className="w-4 h-4 shrink-0 accent-success cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-text-primary truncate">{item.name}</span>
                </label>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setIsConfirmTripOpen(false)}
            className="bg-surface-raised border border-line hover:bg-surface-hover text-text-primary text-xs font-semibold py-2.5 rounded-lg transition-colors cursor-pointer"
          >
            Not yet
          </button>
          <button
            onClick={handleCompleteTrip}
            className="bg-primary hover:bg-primary-hover text-on-primary text-xs font-bold py-2.5 rounded-lg transition-colors cursor-pointer"
          >
            That&apos;s a wrap
          </button>
        </div>
      </dialog>
    </div>
  )
}
