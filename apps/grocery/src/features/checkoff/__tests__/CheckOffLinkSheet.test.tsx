import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CheckOffLinkSheet } from '../components/CheckOffLinkSheet'
import api from '@/lib/axios'
import type { Store } from '@/types/grocery'

vi.mock('@/lib/axios', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

const stores = [{ id: 'aldi', name: 'Aldi' }] as Store[]
const link = (id: string, storeId: string | null = null) => ({
  id,
  token: `token-${id}`,
  storeId,
  expiresAt: '2030-01-01T12:00:00Z',
})

async function mount(existing: ReturnType<typeof link>[] = []) {
  vi.mocked(api.get).mockResolvedValue({ data: { shares: existing } } as never)
  render(<CheckOffLinkSheet isOpen onClose={vi.fn()} listId="list-1" stores={stores} />)
  await waitFor(() => expect(api.get).toHaveBeenCalled())
}

beforeEach(() => {
  // jsdom implements neither of these on <dialog>.
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  })
  vi.clearAllMocks()
})

describe('CheckOffLinkSheet', () => {
  it('makes nothing on opening, and defaults to the whole list for 24 hours', async () => {
    await mount()
    expect(api.post).not.toHaveBeenCalled()

    vi.mocked(api.post).mockResolvedValue({ data: link('a') } as never)
    fireEvent.click(screen.getByRole('button', { name: 'Create link' }))

    await screen.findByRole('list', { name: 'Links that are on' })
    expect(api.post).toHaveBeenCalledWith('/api/lists/shares', {
      listId: 'list-1',
      storeId: null,
      ttlHours: 24,
    })
  })

  it('limits a link to a store and a time', async () => {
    await mount()
    vi.mocked(api.post).mockResolvedValue({ data: link('a', 'aldi') } as never)

    fireEvent.click(screen.getByRole('radio', { name: 'Aldi' }))
    fireEvent.click(screen.getByRole('radio', { name: '3 days' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create link' }))

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/api/lists/shares', {
        listId: 'list-1',
        storeId: 'aldi',
        ttlHours: 72,
      })
    )
  })

  it('copies a link to the public page on this origin', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    await mount([link('a')])

    fireEvent.click(await screen.findByRole('button', { name: 'Copy' }))

    await screen.findByRole('button', { name: 'Copied' })
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/shop#token-a`)
    vi.unstubAllGlobals()
  })

  it('turns a link off, and keeps it listed if that failed', async () => {
    await mount([link('a')])
    vi.mocked(api.delete).mockRejectedValueOnce(new Error('offline'))

    fireEvent.click(await screen.findByRole('button', { name: 'Turn off' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Turn off' })).toBeInTheDocument()

    vi.mocked(api.delete).mockResolvedValueOnce({} as never)
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Turn off' })).not.toBeInTheDocument())
    expect(api.delete).toHaveBeenLastCalledWith('/api/lists/shares/a')
  })
})
