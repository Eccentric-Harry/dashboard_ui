/** Guest mode answers the finance API with the backend's rules (util/MoneyFlow.java). */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { DailyFinancialLog, SpendingSummary, SubscriptionDTO, TransactionDTO } from '@/types/finance'

let api: <T>(method: string, path: string, body?: unknown) => T

beforeAll(async () => {
  // The demo ledger is laid out around today, so pin today before it is built.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T10:00:00+05:30') })
  const { resolveGuestRequest } = await import('@/mocks/guest-api')
  api = (method, path, body) => {
    const res = resolveGuestRequest({ url: `http://localhost/api/v1${path}`, method, body: body ? JSON.stringify(body) : undefined })
    if (!res || res.status !== 200) throw new Error(`${method} ${path} → ${res?.status}`)
    return structuredClone((res.body as { data: unknown }).data) as never
  }
})
afterAll(() => vi.useRealTimers())

const balance = () => api<{ balance: number }>('GET', '/finance/account').balance
const spent = (month: string) => api<SpendingSummary>('GET', `/dashboard/spending-summary?month=${month}`).totalSpent
const row = (id: string) =>
  api<DailyFinancialLog[]>('GET', '/finance/daily-logs').flatMap((l) => Object.values(l.transactions).flat()).find((t) => t.id === id)

const expense = { description: 'Insurance', amount: 2400, category: 'Insurance', type: 'Expense', date: '2026-12-10' }

describe('a payment covering a year', () => {
  it('leaves the balance once and counts a twelfth in each month', () => {
    const before = { balance: balance(), dec: spent('2026-12'), feb: spent('2027-02') }
    const saved = api<TransactionDTO>('POST', '/finance/transactions', { ...expense, coversMonths: 12 })
    expect(balance()).toBe(before.balance - 2400)
    expect(spent('2026-12') - before.dec).toBeCloseTo(200, 5)
    expect(spent('2027-02') - before.feb).toBeCloseTo(200, 5)

    api('DELETE', `/finance/transactions/${saved.id}`)
    expect(balance()).toBe(before.balance)
    expect(spent('2027-02')).toBeCloseTo(before.feb, 5)
  })

  it('survives an edit that does not mention it, and can be put back to one month', () => {
    const { id } = api<TransactionDTO>('POST', '/finance/transactions', { ...expense, coversMonths: 12 })
    api('PUT', `/finance/transactions/${id}`, { ...expense, description: 'Health insurance' })
    expect(row(id!)?.coversMonths).toBe(12)
    api('PUT', `/finance/transactions/${id}`, { ...expense, coversMonths: 1 })
    expect(row(id!)?.coversMonths).toBe(1)
    api('DELETE', `/finance/transactions/${id}`)
  })

  it('is ignored on money that is not spending', () => {
    const { id } = api<TransactionDTO>('POST', '/finance/transactions', { ...expense, type: 'Income', category: 'Salary', coversMonths: 12 })
    expect(row(id!)?.coversMonths).toBeNull()
    api('DELETE', `/finance/transactions/${id}`)
  })
})

describe('bills', () => {
  const plan = { name: 'Domain name', cost: 1200, category: 'Subscriptions', intervalUnit: 'YEAR', intervalCount: 1, billingDate: '2026-12-15' }

  it('stamps a yearly bill’s payment with the year it covers, a monthly one’s with nothing', () => {
    const yearly = api<SubscriptionDTO>('POST', '/subscriptions', plan)
    const paid = api<TransactionDTO>('POST', `/subscriptions/${yearly.id}/payments`, {})
    expect(row(paid.id!)?.coversMonths).toBe(12)
    api('DELETE', `/finance/transactions/${paid.id}`)
    api('DELETE', `/subscriptions/${yearly.id}`)
  })

  it('spreads payments already logged once a bill turns out to be yearly', () => {
    const bill = api<SubscriptionDTO>('POST', '/subscriptions', { ...plan, intervalUnit: 'MONTH' })
    const paid = api<TransactionDTO>('POST', `/subscriptions/${bill.id}/payments`, {})
    expect(row(paid.id!)?.coversMonths).toBeNull()
    api('PUT', `/subscriptions/${bill.id}`, plan)
    expect(row(paid.id!)?.coversMonths).toBe(12)
    api('DELETE', `/finance/transactions/${paid.id}`)
    api('DELETE', `/subscriptions/${bill.id}`)
  })
})
