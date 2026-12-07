import type { FormEvent } from 'react'
import Brand from '../components/Brand'
import { NationFooter } from '../components/DashboardUI'

export default function LandingPage({
  onSubmit,
  error,
  loading,
}: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  error: string
  loading: boolean
}) {
  return (
    <main className='login-page'>
      <section className='login-card'>
        <Brand />
        <p className='eyebrow'>TASK MANAGEMENT PORTAL</p>

        <p className='muted'>
          Sign in to manage assignments and follow up on reports.
        </p>
        <form onSubmit={onSubmit} className='form-stack'>
          <label>
            Username
            <input name='username' required autoComplete='username' />
          </label>
          <label>
            Password
            <input
              name='password'
              type='password'
              required
              autoComplete='current-password'
            />
          </label>
          {error && <p className='alert error'>{error}</p>}
          <button className='button primary full' disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <a className='forgot-password-link' href='/forgot-password'>
          Forgot your password?
        </a>
        <NationFooter />
      </section>
      <div className='login-aside'>
        {/* <div className='aside-mark'>TGN</div> */}
        <p>
          Clear assignments.
          <br />
          Meaningful follow-through.
        </p>
      </div>
    </main>
  )
}
