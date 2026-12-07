import { useState, type FormEvent } from 'react'
import PushNotificationsControl from '../components/PushNotificationsControl'

export default function SettingsPage({
  onChangePassword,
  onGenerateRecoveryCode,
}: {
  onChangePassword: (event: FormEvent<HTMLFormElement>) => Promise<void>
  onGenerateRecoveryCode: () => Promise<string>
}) {
  const [validationError, setValidationError] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [recoveryError, setRecoveryError] = useState('')
  const [recoveryLoading, setRecoveryLoading] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationError('')
    const form = event.currentTarget
    const data = new FormData(form)
    const newPassword = String(data.get('newPassword') ?? '')
    const confirmPassword = String(data.get('confirmPassword') ?? '')
    if (newPassword !== confirmPassword) {
      setValidationError('New password and confirmation do not match.')
      return
    }
    void onChangePassword(event)
  }

  async function generateRecoveryCode() {
    setRecoveryError('')
    setRecoveryCode('')
    setRecoveryLoading(true)
    try {
      setRecoveryCode(await onGenerateRecoveryCode())
    } catch (error) {
      setRecoveryError(
        error instanceof Error ? error.message : 'Could not generate a recovery code.',
      )
    } finally {
      setRecoveryLoading(false)
    }
  }

  async function copyRecoveryCode() {
    try {
      await navigator.clipboard.writeText(recoveryCode)
      setRecoveryError('')
    } catch {
      setRecoveryError('Could not copy the code. Select and copy it manually.')
    }
  }

  return (
    <>
      <div className='page-heading'>
        <div>
          <p className='eyebrow'>ACCOUNT</p>
          <h1>Settings</h1>
          <p className='muted'>Update your sign-in password.</p>
        </div>
      </div>
      <PushNotificationsControl endpoint='/notifications' />
      <section className='panel settings-panel'>
        <div className='panel-heading'>
          <div>
            <h2>Password recovery code</h2>
            <p className='muted'>
              Generate a new code to use if you forget your password. Generating
              another code replaces the previous one.
            </p>
          </div>
        </div>
        <button
          className='button secondary'
          onClick={() => void generateRecoveryCode()}
          disabled={recoveryLoading}
        >
          {recoveryLoading ? 'Generating...' : 'Generate recovery code'}
        </button>
        {recoveryCode && (
          <div className='recovery-code-result'>
            <code>{recoveryCode}</code>
            <button className='button secondary' onClick={() => void copyRecoveryCode()}>
              Copy code
            </button>
          </div>
        )}
        {recoveryError && <p className='alert error'>{recoveryError}</p>}
      </section>
      <section className='panel settings-panel'>
        <div className='panel-heading'>
          <div>
            <h2>Change password</h2>
            <p className='muted'>Choose a password with at least 8 characters.</p>
          </div>
        </div>
        <form onSubmit={submit} className='form-stack'>
          <label>
            Current password
            <input name='currentPassword' type='password' autoComplete='current-password' required />
          </label>
          <label>
            New password
            <input name='newPassword' type='password' minLength={8} autoComplete='new-password' required />
          </label>
          <label>
            Confirm new password
            <input name='confirmPassword' type='password' minLength={8} autoComplete='new-password' required />
          </label>
          {validationError && <p className='alert error'>{validationError}</p>}
          <button className='button primary'>Change password</button>
        </form>
      </section>
    </>
  )
}
