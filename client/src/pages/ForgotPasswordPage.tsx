import { useState, type FormEvent } from 'react'
import { api } from '../api'
import Brand from '../components/Brand'
import { NationFooter } from '../components/DashboardUI'

export default function ForgotPasswordPage() {
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)
  const [loading, setLoading] = useState(false)

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    const form = event.currentTarget
    const data = new FormData(form)
    if (data.get('newPassword') !== data.get('confirmPassword')) {
      setError('New password and confirmation do not match.')
      setLoading(false)
      return
    }
    try {
      await api(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({
            username: data.get('username'),
            recoveryCode: data.get('recoveryCode'),
            newPassword: data.get('newPassword'),
          }),
        },
        false,
      )
      setComplete(true)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to reset your password.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className='login-page'>
      <section className='login-card'>
        <Brand />
        <p className='eyebrow'>ACCOUNT RECOVERY</p>
        <h1>Forgot password?</h1>
        {complete ? (
          <>
            <p className='muted'>
              Your password has been reset. Sign in with your new password.
            </p>
            <a className='button primary full recovery-back' href='/'>
              Back to sign in
            </a>
          </>
        ) : (
          <>
            <p className='muted'>
              Enter your username, saved recovery code, and a new password.
            </p>
            <form onSubmit={resetPassword} className='form-stack login-form'>
              <label>
                Username
                <input name='username' required autoComplete='username' />
              </label>
              <label>
                Recovery code
                <input
                  name='recoveryCode'
                  required
                  autoComplete='off'
                  placeholder='TGN-XXXX-XXXX-XXXX'
                />
              </label>
              <label>
                New password
                <input
                  name='newPassword'
                  type='password'
                  minLength={8}
                  required
                  autoComplete='new-password'
                />
              </label>
              <label>
                Confirm new password
                <input
                  name='confirmPassword'
                  type='password'
                  minLength={8}
                  required
                  autoComplete='new-password'
                />
              </label>
              {error && <p className='alert error'>{error}</p>}
              <button className='button primary full' disabled={loading}>
                {loading ? 'Resetting password...' : 'Reset password'}
              </button>
            </form>
            <a className='forgot-password-link' href='/'>
              Back to sign in
            </a>
          </>
        )}
        <NationFooter />
      </section>
      <div className='login-aside'>
        <p>
          Secure recovery.
          <br />
          No email required.
        </p>
      </div>
    </main>
  )
}
