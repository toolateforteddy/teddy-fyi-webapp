import { useLocation } from 'react-router-dom'
import { Check, CheckSquare, CloudOff, Link2Off, Loader2, Square } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useSharedList } from '@/features/checkoff/hooks/useSharedList'
import type { SharedItem } from '@/features/checkoff/sharedList'

/**
 * `/shop#<token>` — a list handed to somebody for checking things off, no account needed.
 *
 * It does two things, show what is needed and tick it, because the server allows a link
 * nothing else. The token is in the fragment, which a browser never sends anywhere; see
 * `shared_list_url` in the API.
 */
export function SharedListPage() {
  const token = useLocation().hash.slice(1)
  if (!token) {
    return <Frame><Notice title="This link is incomplete" body="Ask whoever sent it to send it again." /></Frame>
  }
  // Keyed, so opening a second link in the same tab starts from that link's own state.
  return <SharedList key={token} token={token} />
}

function SharedList({ token }: { token: string }) {
  const { list, items, unsent, isDead, isStale, setBought } = useSharedList(token)

  if (isDead) {
    return <Frame><Notice title="This link has ended" body="It expired or was turned off. Ask for a new one if you still need it." /></Frame>
  }
  if (!list) {
    return (
      <Frame>
        {isStale ? (
          <Notice title="Can't reach the list" body="Check your connection. This page keeps trying." />
        ) : (
          <Loader2 aria-label="Loading" className="w-8 h-8 text-primary animate-spin mx-auto my-auto" />
        )}
      </Frame>
    )
  }

  const toBuy = items.filter(item => !item.isBought)
  const inCart = items.filter(item => item.isBought)
  const known = new Set(list.categories.map(category => category.id))
  const groups = [
    ...list.categories.map(category => ({
      ...category,
      items: toBuy.filter(item => item.categoryId === category.id),
    })),
    {
      id: '-1',
      name: 'Uncategorized',
      items: toBuy.filter(item => !item.categoryId || !known.has(item.categoryId)),
    },
  ].filter(group => group.items.length > 0)

  return (
    <Frame>
      <header className="pb-4">
        <h1 className="text-2xl font-black tracking-tight break-words">{list.listName}</h1>
        {list.storeName && <p className="text-sm text-text-muted">{list.storeName}</p>}
      </header>

      {isStale && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-line bg-inset px-3 py-2 text-xs text-text-secondary">
          <CloudOff className="w-4 h-4 shrink-0" />
          {unsent > 0
            ? `No connection. ${unsent} ${unsent === 1 ? 'change' : 'changes'} saved here to send later.`
            : 'No connection. You can keep checking things off.'}
        </p>
      )}

      <main className="space-y-6">
        {toBuy.length === 0 && (
          <Check aria-label="Nothing left to get" className="w-12 h-12 text-success mx-auto my-8" />
        )}
        {groups.map(group => (
          <Section key={group.id} title={group.name}>
            {group.items.map(item => <ItemRow key={item.id} item={item} onChange={setBought} />)}
          </Section>
        ))}
        {inCart.length > 0 && (
          <Section title={`In cart (${inCart.length})`} className="pt-4 border-t border-line-faint">
            {inCart.map(item => <ItemRow key={item.id} item={item} onChange={setBought} />)}
          </Section>
        )}
      </main>
    </Frame>
  )
}

function Section({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('space-y-2', className)}>
      <h2 className="text-[10px] font-bold tracking-widest text-text-muted uppercase">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  )
}

function ItemRow({ item, onChange }: { item: SharedItem; onChange: (id: string, isBought: boolean) => void }) {
  // A bare 1 is what an item gets when nobody said how many, so it is not worth a column.
  const amount = item.quantity === '1' && !item.unit ? '' : [item.quantity, item.unit].filter(Boolean).join(' ')
  const Box = item.isBought ? CheckSquare : Square
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={item.isBought}
      onClick={() => onChange(item.id, !item.isBought)}
      className="w-full min-h-14 flex items-center gap-3 px-3 py-2 rounded-lg bg-surface-tile border border-line-faint text-left active:scale-[0.99] transition-transform cursor-pointer"
    >
      <Box className={cn('w-5 h-5 shrink-0', item.isBought ? 'text-success' : 'text-text-muted')} />
      <span className="flex-1 min-w-0">
        <span className={cn('block text-base font-semibold break-words', item.isBought ? 'line-through text-text-muted' : 'text-text-primary')}>
          {item.name}
        </span>
        {item.notes && <span className="block text-xs text-text-muted break-words">{item.notes}</span>}
      </span>
      {amount && <span className="shrink-0 text-sm text-text-secondary">{amount}</span>}
    </button>
  )
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="my-auto text-center space-y-2">
      <Link2Off className="w-9 h-9 text-text-muted mx-auto" />
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-sm text-text-muted">{body}</p>
    </div>
  )
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas text-text-primary flex flex-col items-center font-sans antialiased">
      <div className="app-frame flex-1 flex flex-col px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </div>
  )
}

export default SharedListPage
