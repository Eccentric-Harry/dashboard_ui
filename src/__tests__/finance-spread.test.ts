/**
 * A payment that covers several months: the money leaves once, the cost is shared. Every
 * assertion here is about keeping those two readings of the ledger apart.
 */
import { describe, expect, it } from 'vitest'
import type { DailyFinancialLog, FinancialTransaction, SubscriptionDTO } from '@/types/finance'
import {
  budgetConfigOf,
  countsTowardBudget,
  coverageOf,
  entriesInMonth,
  flattenLogs,
  isCarried,
  monthShares,
  shiftMonth,
  spreadEntries,
  summarize,
} from '@/lib/finance-ledger'
import { billStatus, cycleMonthsOf, monthCostWhenPaid, monthlyCostOf } from '@/lib/finance-recurring'
import { leftoverOffer, monthCapacity } from '@/lib/finance-goals'
import { buildBurndown, dailyBreakdown, spendingComparison } from '@/lib/insights/finance'

const tx = (id: string, amount: number, over: Partial<FinancialTransaction> = {}): FinancialTransaction => ({
  id,
  description: id,
  amount,
  type: 'Expense',
  timestamp: '2026-10-14T06:00:00Z',
  ...over,
})

const day = (d: string, transactions: Record<string, FinancialTransaction[]>): DailyFinancialLog => ({
  id: d,
  dateString: d,
  date: `${d}T06:00:00Z`,
  dailyTotals: { totalExpense: 0, totalIncome: 0 },
  transactions,
})

const yearly = [day('2026-10-14', { Subscriptions: [tx('prime', 1200, { coversMonths: 12 })] })]
const ALL = budgetConfigOf(null)
const FLEX = budgetConfigOf({ budgetScope: 'FLEX' })

describe('monthShares', () => {
  it('adds back up to what was paid, the first month carrying the odd paise', () => {
    const shares = monthShares(1499, 12)
    expect(shares).toHaveLength(12)
    expect(shares[1]).toBe(124.91)
    expect(shares[0]).toBe(124.99)
    expect(Math.round(shares.reduce((s, x) => s + x, 0) * 100)).toBe(149900)
  })

  it('leaves a one-month payment whole', () => {
    expect(monthShares(99.5, 1)).toEqual([99.5])
  })
})

describe('coverageOf', () => {
  it('spreads spending only — never income, transfers or a savings-goal purchase', () => {
    expect(coverageOf({ kind: 'spending', goalId: null, coversMonths: 12 })).toBe(12)
    expect(coverageOf({ kind: 'income', goalId: null, coversMonths: 12 })).toBe(1)
    expect(coverageOf({ kind: 'transfer-out', goalId: null, coversMonths: 12 })).toBe(1)
    expect(coverageOf({ kind: 'spending', goalId: 'g', coversMonths: 12 })).toBe(1)
  })

  it('reads nonsense as sensibly as it can', () => {
    expect(coverageOf({ kind: 'spending', goalId: null, coversMonths: null })).toBe(1)
    expect(coverageOf({ kind: 'spending', goalId: null, coversMonths: -3 })).toBe(1)
    expect(coverageOf({ kind: 'spending', goalId: null, coversMonths: 600 })).toBe(24)
  })
})

describe('spreadEntries', () => {
  const spread = spreadEntries(flattenLogs(yearly))

  it('counts a yearly payment in the month it was paid and the eleven after', () => {
    expect(spread).toHaveLength(12)
    expect(spread.reduce((s, e) => s + e.amount, 0)).toBeCloseTo(1200, 5)
    for (let i = 0; i < 12; i++) {
      expect(summarize(entriesInMonth(spread, shiftMonth('2026-10', i)), ALL).spending).toBe(100)
    }
    expect(entriesInMonth(spread, '2026-09')).toHaveLength(0)
    expect(entriesInMonth(spread, '2027-10')).toHaveLength(0)
  })

  it('keeps the first share on the day it was paid and puts the rest on the 1st', () => {
    const [first] = entriesInMonth(spread, '2026-10')
    expect(first.day).toBe('2026-10-14')
    expect(isCarried(first)).toBe(false)
    const [third] = entriesInMonth(spread, '2026-12')
    expect(third.day).toBe('2026-12-01')
    expect(isCarried(third)).toBe(true)
    expect(third.share).toEqual({ index: 2, months: 12, total: 1200, paidOn: '2026-10-14' })
    expect(third.id).toBe('prime')
  })

  it('never skips a short month for a payment made on the 31st', () => {
    const rows = spreadEntries(flattenLogs([day('2027-01-31', { Health: [tx('gym', 600, { coversMonths: 3 })] })]))
    expect(rows.map((e) => e.day).sort()).toEqual(['2027-01-31', '2027-02-01', '2027-03-01'])
  })

  it('returns the very same array when nothing is spread', () => {
    const rows = flattenLogs([day('2026-10-14', { Food: [tx('lunch', 200)] })])
    expect(spreadEntries(rows)).toBe(rows)
  })
})

describe('cash and cost', () => {
  it('says how much of the money that left is for later months', () => {
    const paid = summarize(flattenLogs(yearly), ALL)
    expect(paid.spending).toBe(1200)
    expect(paid.paidAhead).toBe(1100)
    expect(paid.net).toBe(-1200)
    // Once spread, nothing is ahead any more.
    expect(summarize(entriesInMonth(spreadEntries(flattenLogs(yearly)), '2026-10'), ALL).paidAhead).toBe(0)
  })

  it('treats a spread payment as a commitment: off an everyday budget, on a full one', () => {
    const [share] = spreadEntries(flattenLogs([day('2026-10-14', { Shopping: [tx('plan', 1200, { coversMonths: 12 })] })]))
    expect(countsTowardBudget(share, FLEX)).toBe(false)
    expect(countsTowardBudget(share, ALL)).toBe(true)
  })
})

describe('bill cycles', () => {
  const bill = (over: Partial<SubscriptionDTO>): SubscriptionDTO => ({
    id: 's', name: 'prime', cost: 1200, billingDate: '2026-10-14', intervalUnit: 'YEAR', intervalCount: 1, ...over,
  })

  it('knows how many months a payment covers', () => {
    expect(cycleMonthsOf(bill({}))).toBe(12)
    expect(cycleMonthsOf(bill({ intervalUnit: 'MONTH', intervalCount: 3 }))).toBe(3)
    expect(cycleMonthsOf(bill({ intervalUnit: 'DAY', intervalCount: 28 }))).toBe(1)
    expect(cycleMonthsOf(bill({ intervalUnit: 'DAY', intervalCount: 84 }))).toBe(3)
    expect(cycleMonthsOf(bill({ intervalUnit: 'YEAR', intervalCount: 5 }))).toBe(24)
  })

  it('agrees with itself on the monthly figure', () => {
    expect(monthlyCostOf(bill({ cost: 9000 }))).toBe(750)
    expect(monthCostWhenPaid(bill({ cost: 9000 }))).toBe(750)
  })

  it('stays paid all year on the one payment', () => {
    const status = billStatus(bill({}), flattenLogs(yearly), '2027-03-01')
    expect(status.state).toBe('paid')
    expect(status.nextDue).toBe('2027-10-14')
  })
})

describe('the month hero', () => {
  const logs = [
    ...yearly,
    ...Array.from({ length: 10 }, (_, i) => day(`2026-10-${String(i + 1).padStart(2, '0')}`, { Food: [tx(`oct${i}`, 100)] })),
    ...Array.from({ length: 10 }, (_, i) => day(`2026-11-${String(i + 1).padStart(2, '0')}`, { Food: [tx(`nov${i}`, 100)] })),
  ]
  const input = { today: '2026-11-10', monthKey: '2026-11', logs, monthlyBudget: 5000 }

  it('counts only the share, and never forecasts it forward as a daily habit', () => {
    const b = buildBurndown(input)!
    expect(b.spent).toBe(1100)
    expect(b.dailyRate).toBeCloseTo(100, 5)
    expect(b.projectedTotal).toBeCloseTo(1100 + 100 * 20, 5)
  })

  it('compares like with like instead of last month looking expensive', () => {
    expect(spendingComparison(input)?.previous).toBe(1000)
    expect(spendingComparison({ ...input, today: '2026-11-20' })?.previous).toBe(1100)
  })

  it('draws no ₹1,200 spike on the day it was paid', () => {
    const paidDay = dailyBreakdown({ ...input, monthKey: '2026-10' }).find((d) => d.date === '2026-10-14')
    expect(paidDay?.total).toBe(100)
  })

  it('reserves only this month’s share of a yearly bill still to be paid', () => {
    const b = buildBurndown({
      ...input,
      logs: logs.slice(1),
      subscriptions: [{ id: 's', name: 'Domain', cost: 1200, billingDate: '2026-11-25', intervalUnit: 'YEAR', intervalCount: 1 }],
    })!
    expect(b.committed).toBe(100)
  })
})

describe('savings goals', () => {
  const food = (d: string, amount: number) => day(d, { Food: [tx(`f${d}`, amount)] })
  const counted = spreadEntries(flattenLogs([...yearly, food('2026-10-05', 5000), food('2026-11-05', 5000)]))

  it('sees a yearly plan as a steady cost, not one bad month', () => {
    const cap = monthCapacity({
      account: { monthlyBudget: 3000, takeHomeMonthly: 50000 },
      entries: counted, config: ALL, plans: [], today: '2026-12-02',
    })
    expect(cap.spending).toBe(5100)
  })

  it('does not call a month with only a carried share “history”', () => {
    // January has nothing but the share: no offer to sweep a leftover from a month never logged.
    expect(leftoverOffer({ entries: counted, config: ALL, budget: 8000, today: '2027-02-03' })).toBeNull()
    expect(leftoverOffer({ entries: counted, config: ALL, budget: 8000, today: '2026-12-03' })?.amount).toBe(2900)
  })
})
