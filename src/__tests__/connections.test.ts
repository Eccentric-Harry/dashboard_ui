import { describe, expect, it } from 'vitest'
import { readConnectOutcome, syncedAgo } from '@/lib/connections'
import { resolveGuestRequest } from '@/mocks/guest-api'
import type { Connection } from '@/types/connections'

const NOW = Date.parse('2027-01-07T12:00:00Z')

describe('connected apps', () => {
  it('says how fresh it is', () => {
    expect(syncedAgo(null, NOW)).toBe('not yet')
    expect(syncedAgo('2027-01-07T11:59:40Z', NOW)).toBe('just now')
    expect(syncedAgo('2027-01-07T11:15:00Z', NOW)).toBe('45 min ago')
    expect(syncedAgo('2027-01-07T09:00:00Z', NOW)).toBe('3 h ago')
    expect(syncedAgo('2027-01-06T09:00:00Z', NOW)).toBe('yesterday')
  })

  it('reads the Strava round trip and cleans the address', () => {
    expect(readConnectOutcome('?view=races&connected=strava')).toEqual({ outcome: { kind: 'connected' }, search: '?view=races' })
    expect(readConnectOutcome('?connect_error=scope').outcome).toMatchObject({ kind: 'error' })
    expect(readConnectOutcome('?connect_error=__nope').search).toBe('')
    expect(readConnectOutcome('?view=hello')).toEqual({ outcome: null, search: '?view=hello' })
  })

  it('lets guests disconnect but never pretends to connect them', async () => {
    const call = async (path: string, method: string) => (await resolveGuestRequest({ url: `http://x/api/v1/connections${path}`, method }))!
    expect((await call('/duolingo', 'POST')).status).toBe(400)
    const { body } = await call('/duolingo', 'DELETE')
    expect((body as { data: Connection[] }).data.find((c) => c.provider === 'DUOLINGO')).toMatchObject({ status: 'NOT_CONNECTED', duolingo: null })
  })
})
