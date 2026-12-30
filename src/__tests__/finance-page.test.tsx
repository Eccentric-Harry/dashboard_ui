/**
 * /finance, end to end short of the network: the real route, store, service and HTTP client,
 * answered by the guest API. If a card, a form or the wiring between them breaks, it breaks here.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import { button, click, find, mount, submit, type, unmount, waitFor } from './render'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }))
vi.mock('react-hot-toast', () => ({ default: toast, toast }))

let page: () => ReactElement
let service: typeof import('@/services/finance-service').financeService

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T10:00:00+05:30') })
  localStorage.setItem('isGuest', 'true')
  const { resolveAuthGate } = await import('@/services/http/axios-client')
  resolveAuthGate(true)
  const { FinanceOverviewDashboard } = await import('@/features/finance')
  service = (await import('@/services/finance-service')).financeService
  page = () => <FinanceOverviewDashboard searchParams={new URLSearchParams(window.location.search)} onNavigate={vi.fn()} />
})
afterAll(() => {
  localStorage.clear()
  vi.useRealTimers()
})

const walletKey = () => find('.fin-flow-key').textContent ?? ''
const dialog = () => find('[role="dialog"]')
const amountField = () => find<HTMLInputElement>('.fin-amount-field input', dialog())
const describeField = () => find<HTMLInputElement>('input[placeholder^="e.g. Swiggy"]', dialog())
const search = (text: string) => type(find<HTMLInputElement>('.fin-lg-search input'), text)
const ledger = () => find('.fin-lg')

async function open() {
  await mount(page())
  await waitFor(() => find('.fin-lg-row'))
  await waitFor(() => find('.fin-bill-open'))
}

beforeEach(async () => {
  Object.values(toast).forEach((fn) => typeof fn === 'function' && 'mockClear' in fn && fn.mockClear())
  await open()
})
afterEach(() => unmount())

describe('the route', () => {
  it('shows the month, the wallet, the bills and the ledger', () => {
    expect(document.body.textContent).toContain('Transactions')
    expect(document.body.textContent).toContain('Bills & plans')
    expect(find('.fin-wallet-bills').textContent).toMatch(/Bills/)
    expect(walletKey()).toMatch(/^Spent ₹/)
  })

  it('narrows the ledger to what is searched for', async () => {
    await search('zzz nothing is called this')
    expect(ledger().querySelectorAll('.fin-lg-row')).toHaveLength(0)
    await search('')
    expect(ledger().querySelectorAll('.fin-lg-row').length).toBeGreaterThan(0)
  })

  it('opens every dialog, each named, each with a way out', async () => {
    for (const name of ['Add transaction', 'Update balance', 'Add bill or subscription', 'New savings goal', 'Export', /^Budget/]) {
      await click(button(name))
      expect(dialog().getAttribute('aria-modal')).toBe('true')
      await click(button(/^Close/, dialog()))
      expect(document.querySelector('[role="dialog"]')).toBeNull()
    }
  })
})

describe('a yearly plan', () => {
  it('shows its share months after it was paid, and opens the original payment', async () => {
    await search('gym')
    const share = find('.fin-lg-carried')
    expect(share.textContent).toContain('Gym membership')
    expect(share.textContent).toContain('of 12')
    expect(share.textContent).toContain('₹750')

    await click(find('.fin-lg-carried button'))
    expect(amountField().value).toBe('9000')
    expect(find('[role="radio"][aria-checked="true"]', dialog()).textContent).toBe('1 year')
  })

  it('takes the whole price from the balance but a twelfth from the month', async () => {
    const before = (await service.getAccount()).data!.balance
    const spentBefore = (await service.getSpendingSummary('2026-12')).data!.totalSpent

    await click(button('Add transaction'))
    await type(amountField(), '2400')
    await type(describeField(), 'Cloud backup')
    await click(button('Subscriptions', dialog()))
    await click(button('1 year', dialog()))
    expect(dialog().textContent).toContain('₹200 a month from Dec 2026 to Nov 2027')
    await submit(find<HTMLFormElement>('form', dialog()))
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())

    await waitFor(() => expect(walletKey()).toContain('Paid ahead ₹2,200'))
    expect((await service.getAccount()).data!.balance).toBe(before - 2400)
    expect((await service.getSpendingSummary('2026-12')).data!.totalSpent - spentBefore).toBeCloseTo(200, 5)

    await search('cloud backup')
    const row = find('.fin-lg-row')
    expect(row.textContent).toContain('₹2,400')
    expect(row.textContent).toContain('₹200/mo × 12')

    // Changing your mind puts it all back in the month it was paid.
    await click(row)
    await click(button('This month', dialog()))
    await submit(find<HTMLFormElement>('form', dialog()))
    await waitFor(() => expect(walletKey()).not.toContain('Paid ahead'))
    expect((await service.getSpendingSummary('2026-12')).data!.totalSpent - spentBefore).toBeCloseTo(2400, 5)

    await search('cloud backup')
    await click(find('.fin-lg-row'))
    await click(button('Delete', dialog()))
    await click(button('Delete', find('.confirm-popover')))
    await waitFor(() => expect(document.querySelector('.fin-lg-row')).toBeNull())
    expect((await service.getAccount()).data!.balance).toBe(before)
  })

  it('is only offered for spending', async () => {
    await click(button('Add transaction'))
    expect(document.querySelector('.fin-covers')).not.toBeNull()
    await click(button('Income', dialog()))
    expect(document.querySelector('.fin-covers')).toBeNull()
  })
})

describe('forms', () => {
  it('refuses an amount of nothing and says why', async () => {
    const add = vi.spyOn(service, 'addTransaction')
    await click(button('Add transaction'))
    await submit(find<HTMLFormElement>('form', dialog()))
    expect(dialog().textContent).toContain('Enter an amount greater than 0')
    expect(add).not.toHaveBeenCalled()
    add.mockRestore()
  })

  it('keeps the form and what was typed when the server refuses', async () => {
    const add = vi.spyOn(service, 'addTransaction').mockResolvedValue({
      data: undefined, meta: undefined, status: 'ERROR', httpStatus: 500, error: { message: 'Database is down' },
    } as never)
    await click(button('Add transaction'))
    await type(amountField(), '120')
    await type(describeField(), 'Lunch')
    await click(button('Food', dialog()))
    await submit(find<HTMLFormElement>('form', dialog()))
    await waitFor(() => expect(add).toHaveBeenCalled())
    expect(amountField().value).toBe('120')
    expect(`${dialog().textContent}${JSON.stringify(toast.error.mock.calls)}`).toContain('Database is down')
    add.mockRestore()
  })

  it('asks before throwing away what was typed', async () => {
    await click(button('Add transaction'))
    await type(amountField(), '120')
    await click(button('Close', dialog()))
    expect(document.body.textContent).toContain('Discard changes?')
    await click(button('Keep editing'))
    expect(amountField().value).toBe('120')
  })

  it('saves a new budget into the hero', async () => {
    await click(button(/^Budget/))
    await type(amountField(), '41000')
    await submit(find<HTMLFormElement>('form', dialog()))
    await waitFor(() => expect(find('.fin-hero-budget').textContent).toContain('₹41,000'))
  })
})

describe('bills', () => {
  it('logs a payment in one tap and takes it back', async () => {
    const pay = button(/^Log payment for /)
    const name = pay.getAttribute('aria-label')!.replace('Log payment for ', '')
    const before = (await service.getAccount()).data!.balance
    await click(pay)
    const undo = await waitFor(() => button(`Undo ${name} payment`))
    expect((await service.getAccount()).data!.balance).toBeLessThan(before)
    await click(undo)
    await click(button(/^(Undo|Remove|Delete)/, find('.confirm-popover')))
    await waitFor(() => button(`Log payment for ${name}`))
    expect((await service.getAccount()).data!.balance).toBe(before)
  })
})
