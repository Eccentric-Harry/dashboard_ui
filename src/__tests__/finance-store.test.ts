/** The finance store and service: what is asked of the server, and what happens when it says no. */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const safeCall = vi.fn()
vi.mock('@/services/http/api-request', () => ({ instance: { safeCall } }))
vi.mock('../services/http/api-request', () => ({ instance: { safeCall } }))

const { useFinanceStore, financeActions } = await import('@/store/finance-store')
const { financeService } = await import('@/services/finance-service')

const ok = (data: unknown) => ({ data, status: 'OK', httpStatus: 200, error: undefined })
const failed = { data: undefined, status: 'ERROR', httpStatus: 500, error: { message: 'boom' } }

beforeEach(() => {
  safeCall.mockReset()
  useFinanceStore.setState(useFinanceStore.getInitialState(), true)
})

describe('finance service', () => {
  it('asks for two years of ledger, as far back as a payment can reach', async () => {
    safeCall.mockResolvedValue(ok([]))
    await financeService.getDailyLogs()
    expect(safeCall).toHaveBeenCalledWith(expect.anything(), { query: { days: 731 } })
  })

  it('sends the months a payment covers', async () => {
    safeCall.mockResolvedValue(ok({}))
    const dto = { description: 'Gym', amount: 9000, category: 'Health', type: 'Expense' as const, date: '2026-12-01', coversMonths: 12 }
    await financeService.addTransaction(dto)
    expect(safeCall).toHaveBeenCalledWith(expect.anything(), { body: dto })
  })
})

describe('finance store', () => {
  it('loads the ledger, balance and budget together', async () => {
    safeCall.mockImplementation(async (endpoint: unknown) =>
      JSON.stringify(endpoint).includes('daily-logs') ? ok([{ id: 'l' }]) : ok({ balance: 500, monthlyBudget: 100 }),
    )
    await financeActions.loadAll()
    const state = useFinanceStore.getState()
    expect(state.dailyLogs).toMatchObject({ data: [{ id: 'l' }], loaded: true, loading: false })
    expect(state.account.data?.balance).toBe(500)
    expect(state.budget.data?.monthlyBudget).toBe(100)
  })

  it('marks a failed slice as failed and keeps what the others brought', async () => {
    safeCall.mockImplementation(async (endpoint: unknown) =>
      JSON.stringify(endpoint).includes('daily-logs') ? failed : ok({ balance: 500, monthlyBudget: 100 }),
    )
    await financeActions.loadAll()
    const state = useFinanceStore.getState()
    expect(state.dailyLogs.hasErrors).toBe(true)
    expect(state.dailyLogs.loading).toBe(false)
    expect(state.account.loaded).toBe(true)
  })

  it('keeps the ledger on screen when a refresh fails', async () => {
    safeCall.mockResolvedValue(ok([{ id: 'l' }]))
    await financeActions.loadDailyLogs()
    safeCall.mockResolvedValue(failed)
    await financeActions.loadDailyLogs()
    expect(useFinanceStore.getState().dailyLogs.data).toEqual([{ id: 'l' }])
  })

  it('applies a saved budget to both slices without touching the balance', () => {
    financeActions.applyBalance(900)
    financeActions.applyBudget({ monthlyBudget: 20000, budgetScope: 'FLEX', fixedCategories: ['Rent'] })
    const { account, budget } = useFinanceStore.getState()
    expect(account.data).toMatchObject({ balance: 900, monthlyBudget: 20000, budgetScope: 'FLEX' })
    expect(budget.data).toMatchObject({ monthlyBudget: 20000, fixedCategories: ['Rent'] })
  })
})
