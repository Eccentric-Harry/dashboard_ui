import { useState } from 'react'
import { Copy } from 'lucide-react'
import toast from 'react-hot-toast'
import { YearModal } from '@/features/year/components/year-modal'
import { streakLine } from '@/features/year/spanish/streak-line'
import { syncedAgo } from '@/lib/connections'
import { getErrorMessage } from '@/lib/errors'
import { CONFIG } from '@/services/api-config'
import { connectionsService } from '@/services/connections-service'
import { connectionsActions } from '@/store/connections-store'
import type { Connection } from '@/types/connections'
import { PROVIDER_NAME } from './provider-names'
import '@/features/shopping/shopping-overview.css' // the shared modal grammar (.shopping-modal-*)
import '@/features/year/year-overview.css'

interface ConnectionModalProps {
  connection: Connection
  returnTo: string
  onChanged: () => void
  onClose: () => void
}

/** What Strava's settings page calls the "Authorization Callback Domain": this app's own server. */
const callbackDomain = () => new URL(CONFIG.BACKEND_API_BASE_URL, window.location.href).hostname

export function ConnectionModal(props: ConnectionModalProps) {
  if (props.connection.status === 'CONNECTED') return <Connected {...props} />
  return props.connection.provider === 'STRAVA' ? <ConnectStrava {...props} /> : <ConnectDuolingo {...props} />
}

function ConnectStrava({ connection, returnTo, onClose }: ConnectionModalProps) {
  const [fresh, setFresh] = useState(!connection.hasKeys)
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const domain = callbackDomain()

  const go = async () => {
    setBusy(true)
    const keys = fresh ? { clientId: clientId.trim(), clientSecret: clientSecret.trim() } : {}
    const res = await connectionsService.connectStrava({ ...keys, origin: window.location.origin, returnTo })
    if (res.error || !res.data) {
      setBusy(false)
      toast.error(getErrorMessage(res.error, 'Could not start with Strava'))
      return
    }
    window.location.assign(res.data.url)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(domain)
      toast.success('Copied')
    } catch {
      toast.error('Couldn’t copy. Select it instead.')
    }
  }

  return (
    <YearModal
      title={connection.status === 'NEEDS_RECONNECT' ? 'Reconnect Strava' : 'Connect Strava'}
      sub="Your runs, rides and workouts arrive by themselves."
      saveLabel="Continue to Strava"
      canSave={!fresh || (/^\d+$/.test(clientId.trim()) && clientSecret.trim().length >= 20)}
      busy={busy}
      onSave={() => void go()}
      onClose={onClose}
    >
      <div className="yr-form">
        {connection.error && <p className="yr-hint is-first" role="status">{connection.error}</p>}
        {fresh ? (
          <>
            <ol className="yr-steps">
              <li>
                Open <a href="https://www.strava.com/settings/api" target="_blank" rel="noopener noreferrer">Strava’s API settings</a> and create an app. Strava asks for a paid subscription.
              </li>
              <li>
                Set <b>Authorization Callback Domain</b> to{' '}
                <button type="button" className="yr-copy" onClick={() => void copy()} aria-label={`Copy ${domain}`}>
                  {domain} <Copy size={11} />
                </button>
              </li>
              <li>Copy the two keys here.</li>
            </ol>
            <label className="shopping-field">
              <span>Client ID</span>
              <input inputMode="numeric" autoComplete="off" value={clientId} maxLength={12} onChange={(e) => setClientId(e.target.value)} />
            </label>
            <label className="shopping-field">
              <span>Client Secret</span>
              <input type="password" autoComplete="off" value={clientSecret} maxLength={80} onChange={(e) => setClientSecret(e.target.value)} />
            </label>
          </>
        ) : (
          <p className="yr-sub">
            Your keys are saved. Strava will ask you to approve.{' '}
            <button type="button" className="yr-copy" onClick={() => setFresh(true)}>Use different keys</button>
          </p>
        )}
      </div>
    </YearModal>
  )
}

function ConnectDuolingo({ connection, onChanged, onClose }: ConnectionModalProps) {
  const [username, setUsername] = useState(connection.name ?? '')
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    const res = await connectionsService.connectDuolingo(username.trim().replace(/^@/, ''))
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, 'Could not connect Duolingo'))
      return
    }
    connectionsActions.apply(res.data)
    onChanged()
    onClose()
    toast.success('Duolingo connected. It counts from your next lesson.')
  }

  return (
    <YearModal title="Connect Duolingo" sub="Spanish lessons count here by themselves." saveLabel="Connect" canSave={username.trim() !== ''} busy={busy} onSave={() => void save()} onClose={onClose}>
      <div className="yr-form">
        <label className="shopping-field">
          <span>Your Duolingo username</span>
          <input value={username} maxLength={65} autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <p className="yr-hint is-first">
          Your profile has to be public. No password needed.
        </p>
        <p className="yr-hint is-first">
          Duolingo has no official way to share this, and its terms don’t allow automated reading. This looks at your own profile once an hour at most, and it could stop working. Connect it only if you’re fine with that.
        </p>
      </div>
    </YearModal>
  )
}

function Connected({ connection, onChanged, onClose }: ConnectionModalProps) {
  const [busy, setBusy] = useState(false)
  const [now] = useState(Date.now)
  const name = PROVIDER_NAME[connection.provider]
  const strava = connection.provider === 'STRAVA'
  const { duolingo } = connection

  const syncNow = async () => {
    setBusy(true)
    const changed = await connectionsActions.sync(true)
    setBusy(false)
    if (changed) onChanged()
    toast(changed ? 'Up to date, with something new' : 'Nothing new yet')
    onClose()
  }

  const disconnect = async () => {
    setBusy(true)
    const res = await connectionsService.disconnect(connection.provider)
    setBusy(false)
    if (res.error || !res.data) {
      toast.error(getErrorMessage(res.error, `Could not disconnect ${name}`))
      return
    }
    connectionsActions.apply(res.data)
    onChanged()
    onClose()
  }

  return (
    <YearModal
      title={name}
      sub={`${connection.name ? `${connection.name}. ` : ''}Last synced ${syncedAgo(connection.lastSyncedAt, now)}.`}
      saveLabel="Sync now"
      canSave
      busy={busy}
      onSave={() => void syncNow()}
      onClose={onClose}
      onDelete={() => void disconnect()}
      deleteLabel={['Disconnect', strava ? 'Disconnect and remove copies' : 'Disconnect for good']}
    >
      <div className="yr-form">
        {connection.error && <p className="yr-hint is-first" role="status">{connection.error}</p>}
        {duolingo && (
          <dl className="yr-facts">
            {duolingo.streak > 0 && <div><dt>{streakLine(duolingo).replace(/^d/, 'D')}</dt><dd>{duolingo.streak.toLocaleString()}</dd></div>}
            <div><dt>Spanish this week</dt><dd>{duolingo.spanishXpThisWeek.toLocaleString()} XP</dd></div>
            <div><dt>Spanish in all</dt><dd>{duolingo.spanishXp == null ? 'No course' : `${duolingo.spanishXp.toLocaleString()} XP`}</dd></div>
          </dl>
        )}
        <p className="yr-hint is-first">
          {strava
            ? 'It checks every hour, and when you open the app. What you added by hand is never changed. If you disconnect, the activities copied from Strava go too.'
            : 'It checks every hour, and when you open the app. A day counts when your Spanish XP goes up.'}
        </p>
      </div>
    </YearModal>
  )
}
