import { useEffect, useRef } from 'react'
import toast from 'react-hot-toast'
import { readConnectOutcome } from '@/lib/connections'
import { connectionsActions } from '@/store/connections-store'

const AGAIN_AFTER_MS = 5 * 60_000

/**
 * Brings Strava and Duolingo up to date when a page that shows them opens or comes back into view.
 * The server decides what is stale; `onChanged` runs only when something new arrived.
 */
export function useConnectionSync(onChanged: () => void) {
  const changed = useRef(onChanged)
  useEffect(() => {
    changed.current = onChanged
  })

  useEffect(() => {
    let last = 0
    const refresh = async () => {
      last = Date.now()
      if (await connectionsActions.sync()) changed.current()
    }

    const { outcome, search } = readConnectOutcome(window.location.search)
    if (outcome) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${search}`)
      if (outcome.kind === 'connected') toast.success('Strava connected. Bringing your activities in.')
      else toast.error(outcome.message)
    }

    void connectionsActions.load().then(refresh)
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - last > AGAIN_AFTER_MS) void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])
}
