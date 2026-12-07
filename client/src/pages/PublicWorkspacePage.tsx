import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  api,
  displayDate,
  type Assignee,
  type Assignment,
  type EncryptedAssignment,
} from '../api'
import { decryptAssignment, encryptForAssignee } from '../assignmentCrypto'
import Brand from '../components/Brand'
import { EmptyState, NationFooter } from '../components/DashboardUI'
import PushNotificationsControl from '../components/PushNotificationsControl'

export default function PublicWorkspacePage({ token }: { token: string }) {
  const [assignee, setAssignee] = useState<Assignee | null>(null)
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    try {
      const [person, tasks] = await Promise.all([
        api<Assignee>(`/public/${encodeURIComponent(token)}`, {}, false),
        api<EncryptedAssignment[]>(
          `/public/${encodeURIComponent(token)}/assignments`,
          {},
          false,
        ),
      ])
      setAssignee(person)
      setAssignments(
        await Promise.all(
          tasks.map((task) =>
            decryptAssignment(
              task,
              new Map([[person._id ?? person.id ?? '', token]]),
            ),
          ),
        ),
      )
      setError('')
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Unable to open this workspace.',
      )
    }
  }, [token])
  useEffect(() => {
    void load()
  }, [load])

  async function report(
    event: FormEvent<HTMLFormElement>,
    assignmentId: string,
  ) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    try {
      const report = String(data.get('report') ?? '').trim()
      if (!report) throw new Error('Write a report before submitting.')
      await api(
        `/public/${encodeURIComponent(token)}/assignments/${assignmentId}/report`,
        {
          method: 'POST',
          body: JSON.stringify({
            reportEncrypted: await encryptForAssignee(report, token),
          }),
        },
        false,
      )
      setNotice('Your completion report has been submitted.')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit your report.')
    }
  }

  if (error && !assignee)
    return (
      <main className='public-page'>
        <div className='public-card'>
          <Brand />
          <div className='alert error'>{error}</div>
          <p className='muted'>Please contact your assigner for help.</p>
          <NationFooter />
        </div>
      </main>
    )
  if (!assignee)
    return (
      <main className='public-page'>
        <div className='public-card'>
          <Brand />
          <p className='muted'>Opening your workspace...</p>
          <NationFooter />
        </div>
      </main>
    )
  return (
    <main className='public-page'>
      <div className='public-wrap'>
        <header className='public-header'>
          <Brand />
          <span className='public-pill'>ASSIGNEE PORTAL</span>
        </header>
        <section className='public-welcome'>
          <p className='eyebrow'>YOUR PERSONAL WORKSPACE</p>
          <h1>Welcome, {assignee.name}</h1>
          <p className='muted'>
            {assignee.position} · Your assignments and reports live here.
          </p>
          <p className='muted-msg'>
            Note that every task from RPN should be treated with a sense of
            urgency. Please complete your assignments promptly and submit your
            reports on time.
          </p>
        </section>
        <PushNotificationsControl
          endpoint={`/public/${encodeURIComponent(token)}/notifications`}
          authenticated={false}
        />
        {error && (
          <div className='alert error'>
            {error}
            <button onClick={() => setError('')}>Dismiss</button>
          </div>
        )}
        {notice && (
          <div className='alert success'>
            {notice}
            <button onClick={() => setNotice('')}>Dismiss</button>
          </div>
        )}
        <section>
          <div className='section-title'>
            <h2>Your assignments</h2>
            <span>{assignments.length}</span>
          </div>
          {assignments.length === 0 ? (
            <div className='panel'>
              <EmptyState
                title='Nothing assigned yet'
                text='When work is assigned to you, it will appear here.'
              />
            </div>
          ) : (
            <div className='public-tasks'>
              {assignments.map((task) => {
                const own = task.participants[0]
                const complete = Boolean(own?.completedAt)
                return (
                  <article className='public-task' key={task._id}>
                    <div className='task-meta'>
                      <span
                        className={complete ? 'status done' : 'status pending'}
                      >
                        {complete ? 'Completed' : 'Awaiting report'}
                      </span>
                      <small>
                        {typeof task.category === 'string'
                          ? 'Assignment'
                          : task.category.name}
                      </small>
                    </div>
                    <h3>{task.title}</h3>
                    {task.description && <p>{task.description}</p>}
                    <small className='muted'>
                      Assigned {displayDate(own?.assignedAt)}
                      {complete
                        ? ` · Completed ${displayDate(own?.completedAt)}`
                        : ''}
                    </small>
                    <form
                      onSubmit={(event) => void report(event, task._id)}
                      className='form-stack report-form'
                    >
                      <label>
                        Your completion report
                        <textarea
                          name='report'
                          rows={3}
                          required
                          maxLength={5000}
                          defaultValue={own?.report ?? ''}
                          placeholder='Share what you completed and any relevant details...'
                        />
                      </label>
                      <button className='button primary'>
                        {complete ? 'Update report' : 'Submit report'}
                      </button>
                    </form>
                  </article>
                )
              })}
            </div>
          )}
        </section>
        <NationFooter />
      </div>
    </main>
  )
}
