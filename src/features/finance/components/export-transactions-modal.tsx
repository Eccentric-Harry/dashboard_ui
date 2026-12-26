import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDownToLine, CalendarDays, Check, FileSpreadsheet, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { flattenLogs, localToday, type LedgerEntry } from '@/lib/finance-ledger'
import { financeService } from '@/services/finance-service'
import { cn } from '@/lib/utils'

type ExportPreset = 'month' | 'previous' | '30days' | 'available' | 'custom'

interface ExportTransactionsModalProps {
  open: boolean
  entries: LedgerEntry[]
  onClose: () => void
}

const pad = (n: number) => String(n).padStart(2, '0')
const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const fromKey = (key: string) => {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}
const calendarDaysBetween = (from: string, to: string) => {
  const dayNumber = (key: string) => {
    const [year, month, day] = key.split('-').map(Number)
    return Date.UTC(year, month - 1, day)
  }
  return Math.round((dayNumber(to) - dayNumber(from)) / 86_400_000)
}
const firstOfMonth = (key: string) => `${key.slice(0, 7)}-01`
const previousMonth = (key: string) => {
  const date = fromKey(key)
  date.setDate(1)
  date.setMonth(date.getMonth() - 1)
  return dateKey(date)
}
const shiftDays = (key: string, days: number) => {
  const date = fromKey(key)
  date.setDate(date.getDate() + days)
  return dateKey(date)
}
const formatRangeDate = (key: string) =>
  fromKey(key).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const money = (amount: number) => `₹${Math.round(amount).toLocaleString('en-IN')}`

/** Prefix formula-like text so opening a user-authored label in a spreadsheet is inert. */
function safeText(value: string): string {
  let first = 0
  while (first < value.length && value.charCodeAt(first) <= 32) first++
  return '=+-@'.includes(value[first] ?? '') ? `'${value}` : value
}

const csvCell = (value: string | number): string => {
  const text = typeof value === 'string' ? safeText(value) : String(value)
  return `"${text.replaceAll('"', '""')}"`
}

function rowsToCsv(entries: LedgerEntry[]): string {
  const header = [
    'Date', 'Time', 'Description', 'Category', 'Type', 'Direction',
    'Amount (INR)', 'Net change (INR)', 'Transaction ID', 'Subscription ID', 'Savings goal ID',
  ]
  const rows = entries.map((entry) => {
    const direction = entry.kind === 'transfer-in' ? 'In' : entry.kind === 'transfer-out' ? 'Out' : ''
    const net = entry.kind === 'income' || entry.kind === 'transfer-in' ? entry.amount : -entry.amount
    return [
      entry.day,
      entry.time ?? '',
      entry.description,
      entry.category,
      entry.type,
      direction,
      entry.amount,
      net,
      entry.id,
      entry.subscriptionId ?? '',
      entry.goalId ?? '',
    ].map(csvCell).join(',')
  })
  return `\uFEFF${[header.map(csvCell).join(','), ...rows].join('\r\n')}`
}

function ExportTransactionsModal({ open, entries, onClose }: ExportTransactionsModalProps) {
  const today = localToday()
  const [preset, setPreset] = useState<ExportPreset>('month')
  const [startDate, setStartDate] = useState(firstOfMonth(today))
  const [endDate, setEndDate] = useState(today)
  const [historicalEntries, setHistoricalEntries] = useState<LedgerEntry[] | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState(false)
  const [retryHistory, setRetryHistory] = useState(0)

  useEffect(() => {
    if (!open) return
    // Start each export at the current month; custom edits stay intact while the modal is open.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreset('month')
    setStartDate(firstOfMonth(localToday()))
    setEndDate(localToday())
    setHistoricalEntries(null)
    setHistoryError(false)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  useEffect(() => {
    if (!open || !startDate) return
    const current = localToday()
    const loadedSince = shiftDays(current, -365)
    if (startDate >= loadedSince) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHistoricalEntries(null)
      setHistoryError(false)
      setHistoryLoading(false)
      return
    }

    let cancelled = false
    const days = Math.max(365, calendarDaysBetween(startDate, current) + 1)
    setHistoryLoading(true)
    setHistoryError(false)
    void financeService.getDailyLogs(days).then((result) => {
      if (cancelled) return
      if (result.error || !result.data) throw new Error(result.error?.message ?? 'Could not load transactions')
      setHistoricalEntries(flattenLogs(result.data))
    }).catch(() => {
      if (!cancelled) {
        setHistoricalEntries(null)
        setHistoryError(true)
      }
    }).finally(() => {
      if (!cancelled) setHistoryLoading(false)
    })
    return () => { cancelled = true }
  }, [open, startDate, retryHistory])

  const sourceEntries = historicalEntries ?? entries
  const filtered = useMemo(
    () => sourceEntries.filter((entry) => entry.day >= startDate && entry.day <= endDate),
    [sourceEntries, startDate, endDate],
  )
  const totals = useMemo(() => filtered.reduce(
    (sum, entry) => {
      if (entry.kind === 'spending') sum.spent += entry.amount
      else if (entry.kind === 'income') sum.income += entry.amount
      else sum.transfers += entry.amount
      return sum
    },
    { spent: 0, income: 0, transfers: 0 },
  ), [filtered])
  const validRange = Boolean(startDate && endDate && startDate <= endDate)
  const label = validRange ? `${formatRangeDate(startDate)} – ${formatRangeDate(endDate)}` : 'Choose a valid date range'

  if (!open) return null

  const selectPreset = (next: ExportPreset) => {
    const now = localToday()
    setPreset(next)
    if (next === 'month') {
      setStartDate(firstOfMonth(now))
      setEndDate(now)
    } else if (next === 'previous') {
      const previous = previousMonth(now)
      const start = firstOfMonth(previous)
      const end = dateKey(new Date(fromKey(now).getFullYear(), fromKey(now).getMonth(), 0))
      setStartDate(start)
      setEndDate(end)
    } else if (next === '30days') {
      setStartDate(shiftDays(now, -29))
      setEndDate(now)
    } else if (next === 'available') {
      const dates = entries.map((entry) => entry.day).filter(Boolean).sort()
      setStartDate(dates[0] ?? firstOfMonth(now))
      setEndDate(dates.at(-1) ?? now)
    }
  }

  const download = () => {
    if (!validRange || filtered.length === 0) return
    const blob = new Blob([rowsToCsv(filtered)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `transactions_${startDate}_to_${endDate}.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast.success(`CSV downloaded · ${filtered.length} transaction${filtered.length === 1 ? '' : 's'}`)
    onClose()
  }

  const presets: { id: Exclude<ExportPreset, 'custom'>; label: string }[] = [
    { id: 'month', label: 'This month' },
    { id: 'previous', label: 'Last month' },
    { id: '30days', label: 'Last 30 days' },
    { id: 'available', label: 'All available' },
  ]

  return createPortal(
    <div className="finance-modal-backdrop fin-export-backdrop" role="presentation" onClick={onClose}>
      <section
        className="finance-modal-popover fin-export-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fin-export-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="finance-modal-close" onClick={onClose} aria-label="Close export dialog">
          <X size={15} />
        </button>

        <div className="fin-export-heading">
          <span className="fin-export-icon"><FileSpreadsheet size={19} /></span>
          <div>
            <span className="finance-eyebrow">Take your data with you</span>
            <h2 id="fin-export-title">Export transactions</h2>
            <p>Choose a period and download a clean copy of your ledger.</p>
          </div>
        </div>

        <div className="fin-export-format">
          <span className="fin-export-format-mark">CSV</span>
          <div><strong>Comma-separated values</strong><small>Opens in Excel, Numbers, or Google Sheets</small></div>
          <Check size={15} aria-label="Selected format" />
        </div>

        <div className="fin-export-range">
          <div className="fin-export-label"><CalendarDays size={14} /><span>DATE RANGE</span></div>
          <div className="fin-export-presets" role="group" aria-label="Date range presets">
            {presets.map((item) => (
              <button
                key={item.id}
                type="button"
                className={cn('fin-export-preset', preset === item.id && 'is-active')}
                aria-pressed={preset === item.id}
                onClick={() => selectPreset(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="fin-export-dates">
            <label><span>From</span><input type="date" value={startDate} max={endDate || undefined} onChange={(event) => { setStartDate(event.target.value); setPreset('custom') }} /></label>
            <span className="fin-export-date-arrow" aria-hidden="true">→</span>
            <label><span>To</span><input type="date" value={endDate} min={startDate || undefined} onChange={(event) => { setEndDate(event.target.value); setPreset('custom') }} /></label>
          </div>
        </div>

        <div className="fin-export-preview" aria-live="polite">
          <div className="fin-export-preview-head">
            <div><span className="finance-eyebrow">Export preview</span><strong>{label}</strong></div>
            <span className="fin-export-count">{validRange ? filtered.length : 0} rows</span>
          </div>
          {historyLoading ? (
            <p className="fin-export-empty">Looking for older transactions…</p>
          ) : historyError ? (
            <div className="fin-export-empty-row">
              <p className="fin-export-empty">Couldn’t load older transactions.</p>
              <button type="button" onClick={() => setRetryHistory((value) => value + 1)}>Try again</button>
            </div>
          ) : filtered.length ? (
            <div className="fin-export-stats">
              <div><span>Spent</span><strong>{money(totals.spent)}</strong></div>
              <div><span>Income</span><strong className="is-income">{money(totals.income)}</strong></div>
              <div><span>Transfers</span><strong>{money(totals.transfers)}</strong></div>
            </div>
          ) : (
            <p className="fin-export-empty">No transactions in this period. Try another range to find ledger activity.</p>
          )}
        </div>

        <footer className="fin-export-footer">
          <span>Dates use your local calendar. Amounts are in INR.</span>
          <button type="button" className="fin-export-download" disabled={!validRange || filtered.length === 0 || historyLoading || historyError} onClick={download}>
            <ArrowDownToLine size={15} /> Download CSV
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  )
}

export { ExportTransactionsModal }
