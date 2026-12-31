import { useState } from 'react'
import { Link2, RefreshCw, TriangleAlert } from 'lucide-react'
import { syncedAgo } from '@/lib/connections'
import { cn } from '@/lib/utils'
import { useConnectionsStore } from '@/store/connections-store'
import type { ConnectionProvider } from '@/types/connections'
import { ConnectionModal } from './connection-modal'
import { PROVIDER_NAME } from './provider-names'

interface ConnectionButtonProps {
  provider: ConnectionProvider
  /** The page to come back to after approving. */
  returnTo: string
  onChanged: () => void
}

/** "Connect Strava", or how fresh it is. Either way it opens the same dialog. */
export function ConnectionButton({ provider, returnTo, onChanged }: ConnectionButtonProps) {
  const { data } = useConnectionsStore.use.connections()
  const syncing = useConnectionsStore.use.syncing()
  const [open, setOpen] = useState(false)
  // Read once per render on purpose: the label only has to be roughly right.
  const [now] = useState(Date.now)
  const connection = data.find((c) => c.provider === provider)
  if (!connection) return null

  const name = PROVIDER_NAME[provider]
  const { status, error, lastSyncedAt } = connection
  const trouble = status === 'NEEDS_RECONNECT' || (status === 'CONNECTED' && error != null)
  const Icon = trouble ? TriangleAlert : status === 'CONNECTED' ? RefreshCw : Link2
  const label =
    status === 'NOT_CONNECTED' ? `Connect ${name}`
    : status === 'NEEDS_RECONNECT' ? `Reconnect ${name}`
    : syncing ? `${name}, syncing`
    : error ? `${name} didn’t sync`
    : `${name}, ${syncedAgo(lastSyncedAt, Math.max(now, Date.parse(lastSyncedAt ?? '') || 0))}`

  return (
    <>
      <button type="button" className="yr-soft-btn yr-connect" onClick={() => setOpen(true)}>
        <Icon size={13} aria-hidden="true" className={cn(syncing && status === 'CONNECTED' && !trouble && 'is-spinning')} />
        {label}
      </button>
      {open && <ConnectionModal connection={connection} returnTo={returnTo} onChanged={onChanged} onClose={() => setOpen(false)} />}
    </>
  )
}
