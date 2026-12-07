import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { api, type Assignee, type Assignment, type AssignmentPage, type AssignmentSummary, type EncryptedAssignmentSummary, type Category } from '../api'
import { decryptAssignment, encryptAssignmentForAssignee, encryptLegacyAssignment, getAssigneeTokens } from '../assignmentCrypto'
import Brand from '../components/Brand'
import { NationFooter, SidebarIcon } from '../components/DashboardUI'
import OverviewPage from './OverviewPage'
import CpoSopPage from './CpoSopPage'
import AssigneesPage from './AssigneesPage'
import AssignmentsPage from './AssignmentsPage'
import CreateAssignmentPage from './CreateAssignmentPage'
import CategoriesPage from './CategoriesPage'
import SettingsPage from './SettingsPage'

type SessionUser = { username: string; role: 'admin' | 'assigner' }
type CreatedAssignee = { assignee: Assignee; publicUrl: string }

async function migrateExistingAssignments(assignees: Assignee[]): Promise<void> {
  const tokens = getAssigneeTokens(assignees)
  let page = 1
  let total = 0
  do {
    const result = await api<AssignmentPage>(`/assignments?page=${page}&pageSize=10`)
    total = result.total
    for (const assignment of result.items) {
      const needsEncryption = assignment.title !== undefined ||
        assignment.description !== undefined ||
        assignment.participants.some((participant) =>
          !participant.contentEncrypted || !participant.reportEncrypted ||
          participant.report !== undefined,
        )
      if (!needsEncryption) continue
      const participants = await encryptLegacyAssignment(assignment, tokens)
      await api(`/assignments/${assignment._id}/encrypt`, {
        method: 'POST',
        body: JSON.stringify({ participants }),
      })
    }
    page += 1
  } while ((page - 1) * 10 < total)
}

export default function DashboardPage({
  user,
  onSignOut,
  initialRecoveryCode,
}: {
  user: SessionUser
  onSignOut: () => void
  initialRecoveryCode: string | null
}) {
  const [tab, setTab] = useState<
    'overview' | 'cpo-sop' | 'people' | 'assignments' | 'new-assignment' | 'categories' | 'settings'
  >('overview')
  const [assignees, setAssignees] = useState<Assignee[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [assignmentTotal, setAssignmentTotal] = useState(0)
  const [assignmentPage, setAssignmentPage] = useState(1)
  const [categoryFilter, setCategoryFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [assignmentsLoading, setAssignmentsLoading] = useState(false)
  const [summary, setSummary] = useState<AssignmentSummary>({
    totalAssignments: 0,
    totalReports: 0,
    completedReports: 0,
    categoriesInUse: 0,
    recentAssignments: [],
  })
  const [categories, setCategories] = useState<Category[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [created, setCreated] = useState<CreatedAssignee | null>(null)
  const [recoveryCode, setRecoveryCode] = useState(initialRecoveryCode)
  const migrationComplete = useRef(false)

  const load = useCallback(async () => {
    try {
      const people = await api<Assignee[]>('/assignees')
      setAssignees(people)
      if (!migrationComplete.current) {
        setNotice('Encrypting existing assignment titles, details, and reports...')
        await migrateExistingAssignments(people)
        migrationComplete.current = true
        setNotice('Existing assignment titles, details, and reports are encrypted.')
      }
      const [assignmentSummary, groups] = await Promise.all([
        api<EncryptedAssignmentSummary>('/assignments/summary'),
        api<Category[]>('/categories'),
      ])
      const tokens = getAssigneeTokens(people)
      const recentAssignments = await Promise.all(
        assignmentSummary.recentAssignments.map((assignment) =>
          decryptAssignment(assignment, tokens),
        ),
      )
      setSummary({ ...assignmentSummary, recentAssignments })
      setCategories(groups)
      setError('')
    } catch (e) {
      setNotice('')
      setError(e instanceof Error ? e.message : 'Unable to load the dashboard.')
    }
  }, [])

  const loadAssignmentPage = useCallback(async () => {
    setAssignmentsLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(assignmentPage),
        pageSize: '10',
      })
      if (categoryFilter) params.set('categoryId', categoryFilter)
      if (assigneeFilter) params.set('assigneeId', assigneeFilter)
      const result = await api<AssignmentPage>(
        `/assignments?${params.toString()}`,
      )
      const tokens = getAssigneeTokens(assignees)
      setAssignments(await Promise.all(
        result.items.map((assignment) => decryptAssignment(assignment, tokens)),
      ))
      setAssignmentTotal(result.total)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load assignments.')
    } finally {
      setAssignmentsLoading(false)
    }
  }, [assignmentPage, categoryFilter, assigneeFilter, assignees])

  useEffect(() => {
    void load()
  }, [load])
  useEffect(() => {
    if (tab === 'assignments') void loadAssignmentPage()
  }, [tab, loadAssignmentPage])

  async function createPerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    try {
      const result = await api<CreatedAssignee>('/assignees', {
        method: 'POST',
        body: JSON.stringify({
          name: data.get('name'),
          position: data.get('position'),
        }),
      })
      setCreated(result)
      form.reset()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create assignee.')
    }
  }

  async function removePerson(id: string) {
    if (
      !window.confirm(
        'Remove this assignee? Their assignments will be removed if no other people are attached.',
      )
    )
      return
    try {
      await api(`/assignees/${id}`, { method: 'DELETE' })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove assignee.')
    }
  }

  async function updatePerson(id: string, name: string, position: string): Promise<boolean> {
    try {
      await api(`/assignees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name, position }),
      })
      setNotice('Assignee details updated.')
      await load()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update assignee.')
      return false
    }
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const assigneeIds = data.getAll('assigneeIds').map(String)
    try {
      const title = String(data.get('title') ?? '').trim()
      const description = String(data.get('description') ?? '').trim()
      const tokens = getAssigneeTokens(assignees)
      const encryptedParticipants = await Promise.all(assigneeIds.map((id) => {
        const token = tokens.get(id)
        if (!token) {
          throw new Error('Could not find an encryption key for a selected assignee.')
        }
        return encryptAssignmentForAssignee(title, description, '', token, id)
      }))
      const encryptedPayloads = Object.fromEntries(
        encryptedParticipants.map((participant) => [participant.assigneeId, participant]),
      )
      await api('/assignments', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: data.get('categoryId'),
          assigneeIds,
          encryptedPayloads,
        }),
      })
      form.reset()
      setNotice('Assignment created and shared with the selected assignees.')
      setAssignmentPage(1)
      setTab('assignments')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create assignment.')
    }
  }

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    try {
      await api('/categories', {
        method: 'POST',
        body: JSON.stringify({ name: data.get('name') }),
      })
      form.reset()
      setNotice('Category created.')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create category.')
    }
  }

  async function removeGroup(id: string) {
    if (!window.confirm('Remove this category?')) return
    try {
      await api(`/categories/${id}`, { method: 'DELETE' })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove category.')
    }
  }

  async function updateGroup(id: string, name: string): Promise<boolean> {
    try {
      await api(`/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      })
      setNotice('Category updated.')
      await load()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update category.')
      return false
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget
    const data = new FormData(form)
    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: data.get('currentPassword'),
          newPassword: data.get('newPassword'),
        }),
      })
      form.reset()
      setError('')
      setNotice('Password changed successfully.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change password.')
    }
  }

  async function generateRecoveryCode(): Promise<string> {
    try {
      const result = await api<{ recoveryCode: string }>('/auth/recovery-code', {
        method: 'POST',
      })
      setRecoveryCode(result.recoveryCode)
      setNotice('A new recovery code was generated. Save it somewhere safe.')
      return result.recoveryCode
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not generate a recovery code.')
      throw e
    }
  }

  async function copyRecoveryCode() {
    if (!recoveryCode) return
    try {
      await navigator.clipboard.writeText(recoveryCode)
      setNotice('Recovery code copied to the clipboard.')
    } catch {
      setError('Could not copy the recovery code. Select and copy it manually.')
    }
  }

  const assignmentPageCount = Math.max(
    1,
    Math.ceil(assignmentTotal / 10),
  )
  const tabs = [
    ['overview', 'Overview', 'overview'],
    ['cpo-sop', 'CPO SOP', 'cpo-sop'],
    ['categories', 'Categories', 'categories'],
    ['new-assignment', 'Create Assignments', 'create'],
    ['assignments', 'Assignments', 'assignments'],
    ['people', 'Assignees', 'people'],
    ['settings', 'Settings', 'settings'],
  ] as const
  return (
    <div className='app-shell'>
      <aside className='sidebar'>
        <Brand />
        <div className='side-label'>WORKSPACE</div>
        <nav>
          {tabs.map(([key, label, icon]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`nav-item ${tab === key ? 'active' : ''}`}
            >
              <SidebarIcon name={icon} />
              {label}
            </button>
          ))}
        </nav>
        <div className='sidebar-bottom'>
          <div className='user-chip'>
            <span className='avatar'>
              {user.username.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <b>{user.username}</b>
              <small>{user.role}</small>
            </div>
          </div>
          <button className='nav-item signout' onClick={onSignOut}>
            <SidebarIcon name='signout' />
            Sign out
          </button>
        </div>
      </aside>
      <main className='main-area'>
        <header className='topbar'>
          <span className='crumb'>
            {tabs.find(([key]) => key === tab)?.[1]}
          </span>
          <div className='top-user'>
            {user.role === 'admin' ? 'Administrator' : 'Assigner'}
          </div>
        </header>
        <div className='content'>
          {recoveryCode && (
            <div className='alert success recovery-code-alert'>
              <div>
                <b>Save your recovery code</b>
                <p>Keep this code somewhere safe. It is shown only once.</p>
                <code>{recoveryCode}</code>
              </div>
              <div className='recovery-code-actions'>
                <button onClick={() => void copyRecoveryCode()}>Copy code</button>
                <button onClick={() => setRecoveryCode(null)}>Dismiss</button>
              </div>
            </div>
          )}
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
          {tab === 'overview' && (
            <OverviewPage
              assignees={assignees}
              summary={summary}
              onTab={setTab}
            />
          )}
          {tab === 'cpo-sop' && <CpoSopPage />}
          {tab === 'people' && (
            <AssigneesPage
              assignees={assignees}
              onCreate={createPerson}
              onUpdate={updatePerson}
              onRemove={removePerson}
              created={created}
              onDismiss={() => setCreated(null)}
              onSelectAssignee={(id) => {
                setAssigneeFilter(id)
                setCategoryFilter('')
                setAssignmentPage(1)
                setTab('assignments')
              }}
            />
          )}
          {tab === 'assignments' && (
            <AssignmentsPage
              assignments={assignments}
              total={assignmentTotal}
              page={assignmentPage}
              pageCount={assignmentPageCount}
              loading={assignmentsLoading}
              onPageChange={setAssignmentPage}
              categories={categories}
              assignees={assignees}
              categoryFilter={categoryFilter}
              assigneeFilter={assigneeFilter}
              onCategoryFilterChange={(value) => {
                setCategoryFilter(value)
                setAssignmentPage(1)
              }}
              onAssigneeFilterChange={(value) => {
                setAssigneeFilter(value)
                setAssignmentPage(1)
              }}
              onNew={() => setTab('new-assignment')}
            />
          )}
          {tab === 'new-assignment' && (
            <CreateAssignmentPage
              assignees={assignees}
              categories={categories}
              onCreate={createTask}
              onCancel={() => setTab('assignments')}
            />
          )}
          {tab === 'categories' && (
            <CategoriesPage
              categories={categories}
              onCreate={createGroup}
              onUpdate={updateGroup}
              onRemove={removeGroup}
              onSelectCategory={(id) => {
                setCategoryFilter(id)
                setAssigneeFilter('')
                setAssignmentPage(1)
                setTab('assignments')
              }}
            />
          )}
          {tab === 'settings' && (
            <SettingsPage
              onChangePassword={changePassword}
              onGenerateRecoveryCode={generateRecoveryCode}
            />
          )}
        </div>
        <NationFooter />
      </main>
    </div>
  )
}
