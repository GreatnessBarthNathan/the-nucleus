import { useEffect, useState } from 'react'
import { api } from '../api'

type PushConfig = { configured: boolean; publicKey: string | null }
type PushStatus = { enabled: boolean }

function isPushSupported(): boolean {
  return (
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

function decodeVapidKey(value: string): Uint8Array {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  return Uint8Array.from(raw, (character) => character.charCodeAt(0))
}

export default function PushNotificationsControl({
  endpoint,
  authenticated = true,
}: {
  endpoint: string
  authenticated?: boolean
}) {
  const [configured, setConfigured] = useState(false)
  const [publicKey, setPublicKey] = useState<string | null>(null)
  const [supported, setSupported] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const permission = supported ? Notification.permission : 'default'

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        setSupported(isPushSupported())
        const pushConfig = await api<PushConfig>(
          '/notifications/config',
          {},
          false,
        )
        if (cancelled) return
        setConfigured(pushConfig.configured)
        setPublicKey(pushConfig.publicKey)
        if (!isPushSupported()) return
        const registration = await navigator.serviceWorker.register(
          '/service-worker.js',
        )
        const subscription =
          await registration.pushManager.getSubscription()
        if (!subscription || cancelled) return
        const status = await api<PushStatus>(
          `${endpoint}/status?endpoint=${encodeURIComponent(subscription.endpoint)}`,
          {},
          authenticated,
        )
        if (!cancelled) setEnabled(status.enabled)
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'Unable to check push notification settings.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [authenticated, endpoint])

  async function toggle() {
    setSaving(true)
    setError('')
    try {
      const permissionRequest = enabled
        ? null
        : Notification.requestPermission()
      const registration = await navigator.serviceWorker.register(
        '/service-worker.js',
      )
      const current = await registration.pushManager.getSubscription()
      if (enabled && current) {
        await api(
          `${endpoint}/subscribe`,
          {
            method: 'DELETE',
            body: JSON.stringify({ endpoint: current.endpoint }),
          },
          authenticated,
        )
        await current.unsubscribe()
        setEnabled(false)
        return
      }

      const permission = await permissionRequest
      if (permission !== 'granted') {
        throw new Error(
          permission === 'denied'
            ? 'Notifications are blocked in your browser settings.'
            : 'Notification permission was not granted.',
        )
      }
      if (!publicKey) {
        throw new Error('Push notifications are not configured on this server.')
      }
      const subscription =
        current ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(publicKey),
        }))
      await api(
        `${endpoint}/subscribe`,
        {
          method: 'POST',
          body: JSON.stringify({ subscription: subscription.toJSON() }),
        },
        authenticated,
      )
      setEnabled(true)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to update push notification settings.',
      )
    } finally {
      setSaving(false)
    }
  }

  const message = loading
    ? 'Checking notification settings...'
    : !supported
      ? 'Push notifications require a supported browser and a secure connection (HTTPS or localhost).'
      : !configured
        ? 'Push notifications are not configured for this app yet.'
        : permission === 'denied'
          ? 'Notifications are blocked in your browser settings.'
          : enabled
            ? 'Notifications are enabled on this device.'
            : 'Get notified when there is new activity.'

  return (
    <section className='panel notification-settings'>
      <div className='panel-heading'>
        <div>
          <h2>Push notifications</h2>
          <p className='muted'>{message}</p>
        </div>
        <button
          className={`button ${enabled ? 'secondary' : 'primary'}`}
          type='button'
          onClick={() => void toggle()}
          disabled={
            loading ||
            saving ||
            !supported ||
            (!configured && !enabled) ||
            (!enabled && permission === 'denied')
          }
        >
          {saving
            ? 'Saving...'
            : enabled
              ? 'Disable notifications'
              : 'Enable notifications'}
        </button>
      </div>
      {error && <p className='alert error'>{error}</p>}
    </section>
  )
}
