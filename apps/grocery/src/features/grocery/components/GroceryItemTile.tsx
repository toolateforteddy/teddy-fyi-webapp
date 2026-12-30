import { memo } from 'react'
import { Trash2, Check, Minus, Plus } from 'lucide-react'
import type { GroceryItem, GroceryItemStoreInfo } from '@/types/grocery'
import { cn } from '@/utils/cn'

interface GroceryItemTileProps {
  item: GroceryItem
  isExpanded: boolean
  isPending: boolean
  activeCategories: Array<{ id: string | number; name: string; color: string; icon?: string }>
  activeStores: any[]
  /** Read only while expanded; a collapsed tile is passed an empty list so a store toggle on another item leaves it alone. */
  itemStoreInfos: GroceryItemStoreInfo[]
  onToggleExpand: (itemId: string) => void
  onUpdateQuantity: (itemId: string, increment: boolean) => void
  onUpdateCategory: (itemId: string, categoryId: string | undefined) => void
  onToggleStore: (itemId: string, storeId: string) => void
  onDeleteItem: (itemId: string) => void
}

/**
 * One item on the Need screen.
 *
 * Memoised, and every prop the screen passes is stable across a tap on another tile -- the
 * handlers are `useCallback`s, the category and store lists are memoised, and an unchanged
 * row keeps its identity through a sync -- so a tap re-renders the tile it landed on and
 * not the whole list. Two-column layouts put twice as many of these on screen, which is
 * what made the whole-list re-render worth avoiding.
 */
export const GroceryItemTile = memo(function GroceryItemTile({
  item,
  isExpanded,
  isPending,
  activeCategories,
  activeStores,
  itemStoreInfos,
  onToggleExpand,
  onUpdateQuantity,
  onUpdateCategory,
  onToggleStore,
  onDeleteItem
}: GroceryItemTileProps) {
  return (
    <div
      className={cn(
        "relative min-w-0 overflow-hidden select-none",
        isExpanded ? "col-span-2 rounded-lg border border-line-strong bg-surface-tile" : "border-b border-line"
      )}
    >
      {!isExpanded ? (
        /* CSS Scroll-Snap Horizontal Container for Swipe-to-Delete */
        <div className="w-full h-full flex overflow-x-auto snap-x snap-mandatory scrollbar-none overscroll-x-contain">
          {/* Main Item Row */}
          <button
            type="button"
            aria-expanded={false}
            onClick={() => onToggleExpand(item.id)}
            className="w-full shrink-0 min-h-11 py-1.5 flex items-center gap-2 text-left cursor-pointer active:bg-surface-hover snap-start"
          >
            <span className="flex-1 min-w-0 text-lg leading-tight font-medium break-words line-clamp-2 text-text-primary">
              {item.name}
            </span>
            {isPending && (
              <span className="shrink-0 w-1.5 h-1.5 rounded-full bg-pending animate-pulse" />
            )}
            {item.quantity !== '1' && (
              <span className="shrink-0 text-lg font-semibold text-text-muted">{item.quantity}</span>
            )}
          </button>

          {/* Delete Action Button */}
          <button
            onClick={() => onDeleteItem(item.id)}
            className="w-16 shrink-0 bg-danger-solid flex items-center justify-center text-on-danger cursor-pointer snap-end active:bg-danger-solid-hover transition-colors"
            aria-label="Delete item"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      ) : (
        /* Expanded Drawer Controls */
        <div className="flex flex-col gap-2 p-3 animate-in fade-in duration-100">
          {/* Row 1: Item Name / Action buttons */}
          <div className="flex items-center justify-between w-full">
            <span className="text-lg font-semibold text-text-primary truncate max-w-[70%]">
              {item.name}
            </span>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => onDeleteItem(item.id)}
                className="p-1.5 text-danger hover:text-danger-solid rounded-md hover:bg-danger/10 active:scale-95 cursor-pointer"
                aria-label="Delete item"
              >
                <Trash2 className="w-4.5 h-4.5" />
              </button>
              <button 
                onClick={() => onToggleExpand(item.id)}
                className="p-1.5 text-text-muted hover:text-text-primary rounded-md hover:bg-surface-hover active:scale-95 cursor-pointer"
                aria-label="Close edit"
              >
                <Check className="w-4.5 h-4.5 text-primary" />
              </button>
            </div>
          </div>

          {/* Row 2: Category and Quantity Controls */}
          <div className="flex items-center justify-between gap-4 pt-2 border-t border-line/60">
            {/* Category Selector */}
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <select
                aria-label="Category"
                value={item.categoryId && activeCategories.some(c => c.id === item.categoryId) ? item.categoryId : ''}
                onChange={(e) => {
                  const newCatId = e.target.value ? e.target.value : undefined
                  onUpdateCategory(item.id, newCatId)
                }}
                className="bg-inset border border-line rounded-md px-2 py-1 text-xs focus:outline-none focus:border-primary text-text-primary w-full max-w-[130px] cursor-pointer"
              >
                <option value="" className="bg-surface-tile text-text-muted">Uncategorized</option>
                {activeCategories.map(cat => (
                  <option key={cat.id} value={cat.id} className="bg-surface-tile text-text-primary">
                    {cat.icon ? `${cat.icon} ${cat.name}` : cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Quantity Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-medium text-text-muted" aria-label={`Quantity ${item.quantity}`}>x{item.quantity}</span>
              <div className="flex items-center gap-1 bg-inset rounded-lg p-0.5 border border-line">
                <button 
                  onClick={() => onUpdateQuantity(item.id, false)}
                  className="p-1 text-text-muted hover:text-text-primary hover:bg-surface-tile rounded-md active:scale-95 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button 
                  onClick={() => onUpdateQuantity(item.id, true)}
                  className="p-1 text-text-muted hover:text-text-primary hover:bg-surface-tile rounded-md active:scale-95 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 3: Store Selector */}
          <div className="flex items-center gap-1.5 pt-2 border-t border-line/60 overflow-x-auto scrollbar-none">
            <div role="group" aria-label="Stores" className="flex gap-1.5 overflow-x-auto pb-0.5">
              {activeStores.length === 0 ? (
                <span className="text-xs text-text-subtle italic">No stores configured</span>
              ) : (
                activeStores.map(store => {
                  const isSelected = itemStoreInfos.some(
                    info => info.groceryItemId === item.id && info.storeId === store.id && !info.is_deleted && info.isAvailable
                  )
                  return (
                    <button
                      key={store.id}
                      onClick={() => onToggleStore(item.id, store.id)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap",
                        isSelected
                          ? "bg-primary/20 text-primary border-primary/40 hover:bg-primary/30"
                          : "bg-inset text-text-muted border-line hover:border-line-strong hover:text-text-primary"
                      )}
                    >
                      {store.name}
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
})
