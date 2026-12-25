import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SharedListPage } from '@/routes/SharedListPage'
import { POLL_MS } from '../hooks/useSharedList'

/**
 * The person on this page is in a shop, on somebody else's list, with bad signal. What
 * matters is that a tick is never lost and never undone by an answer that was already on
 * its way when they made it.
 */

/** A stand-in for the API holding the real state, reachable or not. */
let server: { bought: Record<string, boolean>; extra: string[]; mode: 'up' | 'offline' | 'dead' }
const fetchMock = vi.fn()

function body() {
  const names = ['Milk', 'Eggs', ...server.extra]
  return {
    listName: 'Weekly shop',
    storeName: 'Aldi',
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    categories: [{ id: 'dairy', name: 'Dairy' }],
    items: names.map(name => ({
      id: name.toLowerCase(),
      name,
      quantity: '2',
      unit: null,
      notes: name === 'Milk' ? 'the blue one' : null,
      categoryId: name === 'Milk' ? 'dairy' : null,
      isBought: server.bought[name.toLowerCase()] ?? false,
    })),
  }
}

function answer(_url: string, init: RequestInit) {
  if (server.mode === 'offline') return Promise.reject(new TypeError('Failed to fetch'))
  if (server.mode === 'dead') return Promise.resolve(new Response('{}', { status: 404 }))
  if (init.method === 'POST') {
    for (const check of JSON.parse(init.body as string).checks) server.bought[check.id] = check.isBought
  }
  return Promise.resolve(new Response(JSON.stringify(body()), { status: 200 }))
}

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))

async function open(hash = '#tok') {
  render(
    <MemoryRouter initialEntries={[`/shop${hash}`]}>
      <SharedListPage />
    </MemoryRouter>
  )
  await settle()
}

const box = (name: RegExp) => screen.getByRole('checkbox', { name })
const isChecked = (name: RegExp) => box(name).getAttribute('aria-checked') === 'true'

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  server = { bought: {}, extra: [], mode: 'up' }
  fetchMock.mockReset().mockImplementation(answer)
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('SharedListPage', () => {
  it('shows the list by category, with the notes, and sends the token as a header only', async () => {
    await open()

    expect(screen.getByRole('heading', { name: 'Weekly shop' })).toBeInTheDocument()
    expect(screen.getByText('Aldi')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Dairy' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Uncategorized' })).toBeInTheDocument()
    expect(screen.getByText('the blue one')).toBeInTheDocument()

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).not.toContain('tok')
    expect(init.headers.Authorization).toBe('Bearer tok')
  })

  it('checks an item off and back on', async () => {
    await open()

    fireEvent.click(box(/Milk/))
    expect(isChecked(/Milk/)).toBe(true)
    await settle()
    expect(server.bought.milk).toBe(true)

    fireEvent.click(box(/Milk/))
    await settle()
    expect(server.bought.milk).toBe(false)
    expect(isChecked(/Milk/)).toBe(false)
  })

  it('picks up what the household adds mid-trip', async () => {
    await open()
    server.extra = ['Bread']

    await settle(POLL_MS)

    expect(box(/Bread/)).toBeInTheDocument()
  })

  it('keeps ticks made without signal through a reload, and sends them once it is back', async () => {
    await open()
    server.mode = 'offline'
    fireEvent.click(box(/Milk/))
    fireEvent.click(box(/Eggs/))
    await settle()
    expect(screen.getByRole('status')).toHaveTextContent('2 changes saved here')

    cleanup()
    await open()
    expect(isChecked(/Milk/)).toBe(true)
    expect(server.bought).toEqual({})

    server.mode = 'up'
    await act(async () => {
      window.dispatchEvent(new Event('online'))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(server.bought).toEqual({ milk: true, eggs: true })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('does not let an answer already in flight undo a tick', async () => {
    let release = () => {}
    await open()
    const stale = new Response(JSON.stringify(body()))
    fetchMock.mockImplementationOnce(
      () => new Promise<Response>(resolve => { release = () => resolve(stale) })
    )
    await settle(POLL_MS)

    fireEvent.click(box(/Milk/))
    release()
    await settle()

    expect(isChecked(/Milk/)).toBe(true)
    expect(server.bought.milk).toBe(true)
  })

  it('says when the link has ended, forgets the list, and stops asking', async () => {
    await open()
    server.mode = 'dead'
    await settle(POLL_MS)

    expect(screen.getByText('This link has ended')).toBeInTheDocument()
    expect(localStorage.getItem('grocery_shared_lists')).toBe('{}')

    const calls = fetchMock.mock.calls.length
    await settle(POLL_MS * 3)
    expect(fetchMock).toHaveBeenCalledTimes(calls)
  })

  it('says so when the token was cut off', async () => {
    await open('')
    expect(screen.getByText('This link is incomplete')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
