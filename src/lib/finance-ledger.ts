 // The one place the client decides what a finance transaction *means*.
//
// Every card on /finance, the shared insights engine and Home read transactions
// through `flattenLogs` + `txKind`, so "spending" can never mean one thing on the
// donut and another on the budget ring. Mirrors backend `util/MoneyFlow.java` —
// keep the two in step (null type = spending; transfers are never spending or income).

import type {
  BudgetScope,
  DailyFinancialLog,
  FinancialTransaction,
  TransactionType,
  TransferDirection,
} from '@/types/finance'
import { isoDate } from '@/lib/insights/engine'

/** spending → counts toward the budget; transfer-* → moves the balance only. */
export type TxKind = 'spending' | 'income' | 'transfer-out' | 'transfer-in'

export interface LedgerEntry {
  /** Empty only for a row the server couldn't give an id (not editable). */
  id: string
  description: string
  amount: number
  category: string
  kind: TxKind
  type: TransactionType
  direction?: TransferDirection
  /** Local calendar day the row belongs to, 'YYYY-MM-DD'. */
  day: string
  /** Epoch ms of the logged time; NaN-safe (0 when unknown). */
  at: number
  /** Clock time ("09:14 PM"), or null when the row was stored at midnight (no real time). */
  time: string | null
  subscriptionId: string | null
  /** Savings goal this row sets aside for (transfer-out), takes out of (transfer-in), or was bought from (spending). */
  goalId: string | null
  /** Months the payment covers, as stored; null/absent reads as 1. Read it through `coverageOf`. */
  coversMonths?: number | null
  /** Set only by `spreadEntries`: this row is one month's share of a longer payment. */
  share?: MonthShare
}

/** One month's part of a payment that covers several. */
export interface MonthShare {
  /** 0 = the month it was paid in. */
  index: number
  months: number
  /** What was actually paid, and when. */
  total: number
  paidOn: string
}

export interface BudgetConfig {
  scope: BudgetScope
  fixedCategories: string[]
}

/** Categories treated as fixed costs under a FLEX budget (backend MoneyFlow.DEFAULT_FIXED_CATEGORIES). */
export const DEFAULT_FIXED_CATEGORIES = [
  'Rent',
  'Bills',
  'Bills & Utilities',
  'Utilities',
  'Subscriptions',
  'Insurance',
  'EMI',
]

/** The category money sent home is filed under. */
export const FAMILY_CATEGORY = 'Family'

/** Categories offered per kind in the add form (user history is merged in on top). */
export const SPENDING_CATEGORIES = [
  'Food', 'Groceries', 'Dining', 'Transport', 'Shopping', 'Rent', 'Bills',
  'Subscriptions', 'Health', 'Entertainment', 'Outing', 'Personal', 'Miscellaneous',
]
export const INCOME_CATEGORIES = ['Salary', 'Income', 'Refund', 'Gift']
export const TRANSFER_OUT_CATEGORIES = [FAMILY_CATEGORY, 'Lending', 'Savings', 'Investment', 'Card Payment']
export const TRANSFER_IN_CATEGORIES = ['Loan Recovery', FAMILY_CATEGORY, 'Savings', 'Investment']

/**
 * Buckets that were logged as spending before transfers existed but are really money
 * moved — surfaced as a one-tap "move to transfers" nudge, never converted silently.
 */
export const LEGACY_TRANSFER_BUCKETS: { category: string; target: string; direction: TransferDirection; label: string }[] = [
  { category: 'To Home', target: FAMILY_CATEGORY, direction: 'OUT', label: 'sent home' },
  { category: 'Sent Home', target: FAMILY_CATEGORY, direction: 'OUT', label: 'sent home' },
  { category: FAMILY_CATEGORY, target: FAMILY_CATEGORY, direction: 'OUT', label: 'sent home' },
  { category: 'Lending', target: 'Lending', direction: 'OUT', label: 'lent out' },
  { category: 'Loan Recovery', target: 'Loan Recovery', direction: 'IN', label: 'paid back to you' },
]

const INCOME_HINT = /income|salary/i

/** Legacy rows have no type; they were all spending unless the category says income. */
export function txKind(tx: Pick<FinancialTransaction, 'type' | 'direction'>, category: string): TxKind {
  const type = tx.type?.toLowerCase()
  if (type === 'transfer') return tx.direction === 'IN' ? 'transfer-in' : 'transfer-out'
  if (type === 'income') return 'income'
  if (type === 'expense') return 'spending'
  return INCOME_HINT.test(category) ? 'income' : 'spending'
}

export const isTransferKind = (kind: TxKind): boolean => kind === 'transfer-out' || kind === 'transfer-in'

/** + for money in, − for money out — how a row moves the balance. */
export const signedAmount = (entry: Pick<LedgerEntry, 'kind' | 'amount'>): number =>
  entry.kind === 'income' || entry.kind === 'transfer-in' ? entry.amount : -entry.amount

/** Today as a local 'YYYY-MM-DD' — never `toISOString()`, which is the UTC day (wrong 00:00–05:30 IST). */
export const localToday = (): string => isoDate(new Date())

/**
 * The local day a log holds. `dateString` is authoritative; `date` is the Instant of the
 * day's first transaction, so slicing it gives the UTC day — a 1 AM IST payment would land
 * on the previous day (and in the previous month on the 1st).
 */
export function logDay(log: Pick<DailyFinancialLog, 'dateString' | 'date'>): string {
  if (log.dateString) return log.dateString
  if (/^\d{4}-\d{2}-\d{2}$/.test(log.date)) return log.date
  const parsed = new Date(log.date)
  return Number.isNaN(parsed.getTime()) ? log.date.slice(0, 10) : isoDate(parsed)
}

const clockTime = (at: Date): string | null =>
  Number.isNaN(at.getTime()) || (at.getHours() === 0 && at.getMinutes() === 0)
    ? null
    : at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const normalizeType = (kind: TxKind): TransactionType =>
  kind === 'income' ? 'Income' : kind === 'spending' ? 'Expense' : 'Transfer'

const newestFirst = (entries: LedgerEntry[]): LedgerEntry[] =>
  entries.sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at || b.id.localeCompare(a.id))

/** Every transaction across `logs`, newest first. */
export function flattenLogs(logs: DailyFinancialLog[]): LedgerEntry[] {
  const out: LedgerEntry[] = []
  for (const log of logs) {
    const day = logDay(log)
    for (const [category, txs] of Object.entries(log.transactions ?? {})) {
      for (const tx of txs ?? []) {
        const kind = txKind(tx, category)
        const at = new Date(tx.timestamp)
        out.push({
          id: tx.id ?? '',
          description: tx.description ?? '',
          amount: Number(tx.amount) || 0,
          category,
          kind,
          type: normalizeType(kind),
          direction: isTransferKind(kind) ? (kind === 'transfer-in' ? 'IN' : 'OUT') : undefined,
          day,
          at: Number.isNaN(at.getTime()) ? 0 : at.getTime(),
          time: clockTime(at),
          subscriptionId: tx.subscriptionId ?? null,
          goalId: tx.goalId ?? null,
          coversMonths: tx.coversMonths ?? null,
        })
      }
    }
  }
  return newestFirst(out)
}

// ---------- Payments that cover several months ----------
//
// The ledger answers two different questions. *What left my account?* reads the rows as
// logged (`flattenLogs`): the balance, the wallet, the ledger, whether a bill is paid.
// *What did this month cost me?* reads them through `spreadEntries`: a yearly plan paid in
// December is a twelfth of its price in December and in each of the eleven months after,
// so the hero, the budget, the breakdown and every trend see a year as a year.

/** The longest stretch one payment can be spread over (backend `MoneyFlow.MAX_COVER_MONTHS`). */
export const MAX_COVER_MONTHS = 24

/** Months a row counts in: only spending that isn't a savings-goal purchase is ever spread. */
export function coverageOf(entry: Pick<LedgerEntry, 'kind' | 'goalId' | 'coversMonths'>): number {
  if (entry.kind !== 'spending' || entry.goalId || !entry.coversMonths) return 1
  return Math.min(MAX_COVER_MONTHS, Math.max(1, Math.trunc(entry.coversMonths)))
}

/**
 * `amount` split over `months`, equal to the paisa; the first month carries the rounding
 * remainder so the shares add back up to what was paid (backend `MoneyFlow.shareIn`).
 */
export function monthShares(amount: number, months: number): number[] {
  if (months <= 1) return [amount]
  const paise = Math.round(amount * 100)
  const share = Math.floor(paise / months)
  return Array.from({ length: months }, (_, i) => (i === 0 ? paise - share * (months - 1) : share) / 100)
}

/** 'YYYY-MM' plus `by` months. */
export function shiftMonth(monthKey: string, by: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  return isoDate(new Date(y, m - 1 + by, 1)).slice(0, 7)
}

/**
 * The ledger as months pay for it: a payment covering several months becomes one row per
 * month, each with that month's share. The first stays on the day it was paid; the rest land
 * on the 1st — the cost is known from the start of the month. Includes months still to come,
 * so always narrow with `entriesInMonth`. Never use it for the balance or for bill payments.
 */
export function spreadEntries(entries: LedgerEntry[]): LedgerEntry[] {
  if (!entries.some((e) => coverageOf(e) > 1)) return entries
  const out: LedgerEntry[] = []
  for (const e of entries) {
    const months = coverageOf(e)
    if (months === 1) {
      out.push(e)
      continue
    }
    monthShares(e.amount, months).forEach((amount, index) => {
      const share: MonthShare = { index, months, total: e.amount, paidOn: e.day }
      if (index === 0) {
        out.push({ ...e, amount, share })
        return
      }
      const day = `${shiftMonth(e.day.slice(0, 7), index)}-01`
      out.push({ ...e, amount, share, day, at: new Date(`${day}T00:00:00`).getTime(), time: null })
    })
  }
  return newestFirst(out)
}

/** A share of something paid in an earlier month — it counts, but nothing happened that day. */
export const isCarried = (entry: Pick<LedgerEntry, 'share'>): boolean => (entry.share?.index ?? 0) > 0

export const entriesInMonth = (entries: LedgerEntry[], monthKey: string): LedgerEntry[] =>
  entries.filter((e) => e.day.startsWith(monthKey))

// ---------- Budget coverage ----------

export function budgetConfigOf(account?: { budgetScope?: BudgetScope; fixedCategories?: string[] } | null): BudgetConfig {
  return {
    scope: account?.budgetScope === 'FLEX' ? 'FLEX' : 'ALL',
    fixedCategories: account?.fixedCategories ?? DEFAULT_FIXED_CATEGORIES,
  }
}

const fixedSetOf = (config: BudgetConfig): Set<string> =>
  new Set(config.fixedCategories.map((c) => c.trim().toLowerCase()))

/**
 * A fixed cost: a fixed category, a payment against a recurring bill, or anything paid up
 * front for several months (a commitment, however it's filed).
 */
export function isFixedEntry(
  entry: Pick<LedgerEntry, 'category' | 'subscriptionId' | 'coversMonths'>,
  config: BudgetConfig,
): boolean {
  return Boolean(entry.subscriptionId) || (entry.coversMonths ?? 1) > 1 || fixedSetOf(config).has(entry.category.trim().toLowerCase())
}

/**
 * A purchase paid for from a savings goal. Still spending — the money is gone — but it was
 * saved for over earlier months, so it never counts against this month's budget, the
 * forecast, the trends or the anomaly scan (backend `MoneyFlow.isFromSavings`).
 */
export const isFromSavings = (entry: Pick<LedgerEntry, 'kind' | 'goalId'>): boolean =>
  entry.kind === 'spending' && Boolean(entry.goalId)

/** Whether a row counts against the monthly budget. Only spending ever does, and never a goal purchase. */
export function countsTowardBudget(entry: LedgerEntry, config: BudgetConfig): boolean {
  if (entry.kind !== 'spending' || entry.goalId) return false
  return config.scope === 'ALL' || !isFixedEntry(entry, config)
}

// ---------- Month summary ----------

export interface MoneySummary {
  /** All spending (transfers excluded). */
  spending: number
  /** Spending measured against the budget (= spending under ALL). */
  budgeted: number
  /** Fixed-cost spending (rent, bills, recurring payments). */
  fixed: number
  /** Purchases paid for from a savings goal (included in `spending`, never in `budgeted`). */
  fromSavings: number
  /** Money set aside for goals (included in `transferOut`). */
  setAside: number
  /** Money taken back out of goals, incl. what paid for a goal purchase (included in `transferIn`). */
  takenOut: number
  /**
   * The part of this period's payments that later months will pay for (included in
   * `spending`). Only non-zero over rows as logged; `spreadEntries` has already moved it.
   */
  paidAhead: number
  income: number
  transferOut: number
  transferIn: number
  /** Net change in cash: money in − money out, across every kind. */
  net: number
  count: number
  spendingCount: number
}

export function summarize(entries: LedgerEntry[], config: BudgetConfig): MoneySummary {
  const s: MoneySummary = {
    spending: 0, budgeted: 0, fixed: 0, fromSavings: 0, setAside: 0, takenOut: 0, paidAhead: 0,
    income: 0, transferOut: 0, transferIn: 0, net: 0, count: 0, spendingCount: 0,
  }
  for (const e of entries) {
    s.count++
    s.net += signedAmount(e)
    if (e.kind === 'spending') {
      s.spending += e.amount
      s.spendingCount++
      if (!e.share && coverageOf(e) > 1) s.paidAhead += e.amount - monthShares(e.amount, coverageOf(e))[0]
      if (countsTowardBudget(e, config)) s.budgeted += e.amount
      if (e.goalId) s.fromSavings += e.amount
      else if (isFixedEntry(e, config)) s.fixed += e.amount
    } else if (e.kind === 'income') s.income += e.amount
    else if (e.kind === 'transfer-out') {
      s.transferOut += e.amount
      if (e.goalId) s.setAside += e.amount
    } else {
      s.transferIn += e.amount
      if (e.goalId) s.takenOut += e.amount
    }
  }
  return s
}

/** Month keys present in the entries plus the current and selected months, newest first. */
export function monthOptions(entries: LedgerEntry[], ...always: string[]): [string, string][] {
  const keys = new Set<string>(always.filter(Boolean))
  for (const e of entries) keys.add(e.day.slice(0, 7))
  return [...keys]
    .sort((a, b) => b.localeCompare(a))
    .map((key) => [
      key,
      new Date(`${key}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    ])
}
