import { useState, type FormEvent } from 'react'
import { api, getToken, setToken } from './api'
import LandingPage from './pages/LandingPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import DashboardPage from './pages/DashboardPage'
import PublicWorkspacePage from './pages/PublicWorkspacePage'

type SessionUser = { username: string; role: 'admin' | 'assigner' }

function App() {
  const publicToken = window.location.pathname.match(/^\/public\/([^/]+)/)?.[1]
  const [session, setSession] = useState<SessionUser | null>(() => {
    const raw = localStorage.getItem('tgn-user')
    return raw ? (JSON.parse(raw) as SessionUser) : null
  })
  const [loginError, setLoginError] = useState('')
  const [loading, setLoading] = useState(false)
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null)

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoginError('')
    setLoading(true)
    const data = new FormData(event.currentTarget)
    try {
      const result = await api<{
        token: string
        user: SessionUser
        recoveryCode?: string
      }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({
            username: data.get('username'),
            password: data.get('password'),
          }),
        },
        false,
      )
      setToken(result.token)
      localStorage.setItem('tgn-user', JSON.stringify(result.user))
      setRecoveryCode(result.recoveryCode ?? null)
      setSession(result.user)
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : 'Unable to sign in.',
      )
    } finally {
      setLoading(false)
    }
  }

  function signOut() {
    setToken(null)
    localStorage.removeItem('tgn-user')
    setRecoveryCode(null)
    setSession(null)
  }

  if (publicToken)
    return <PublicWorkspacePage token={decodeURIComponent(publicToken)} />
  if (window.location.pathname === '/forgot-password')
    return <ForgotPasswordPage />
  if (!session || !getToken())
    return <LandingPage onSubmit={signIn} error={loginError} loading={loading} />
  return (
    <DashboardPage
      user={session}
      onSignOut={signOut}
      initialRecoveryCode={recoveryCode}
    />
  )
}

export default App
