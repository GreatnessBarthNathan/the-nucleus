import { useState, type FormEvent } from 'react'
import type { Assignee } from '../api'
import { EmptyState } from '../components/DashboardUI'

type CreatedAssignee = { assignee: Assignee; publicUrl: string }
const positions = [
  'Bishop',
  'The 12',
  'The 7',
  'The 24 males',
  'The 24 Females',
  'The 40 males',
  'The 40 females',
]

export default function AssigneesPage({
  assignees,
  onCreate,
  onUpdate,
  onRemove,
  created,
  onDismiss,
  onSelectAssignee,
}: {
  assignees: Assignee[]
  onCreate: (event: FormEvent<HTMLFormElement>) => void
  onUpdate: (id: string, name: string, position: string) => Promise<boolean>
  onRemove: (id: string) => void
  created: CreatedAssignee | null
  onDismiss: () => void
  onSelectAssignee: (id: string) => void
}) {
  const [copied, setCopied] = useState(false)
  const [copiedAssigneeId, setCopiedAssigneeId] = useState<string | null>(null)
  const [copyError, setCopyError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  async function copyLink() {
    if (!created) return
    try {
      await navigator.clipboard.writeText(created.publicUrl)
      setCopied(true)
      setCopyError('')
    } catch {
      setCopyError(
        'Could not copy the link. Check clipboard permissions and try again.',
      )
    }
  }
  async function copyAssigneeLink(person: Assignee) {
    if (!person.publicUrl || !person._id) return
    try {
      await navigator.clipboard.writeText(person.publicUrl)
      setCopiedAssigneeId(person._id)
      setCopyError('')
    } catch {
      setCopyError(
        'Could not copy the link. Check clipboard permissions and try again.',
      )
    }
  }
  return (
    <>
      <div className='page-heading'>
        <div>
          <p className='eyebrow'>YOUR TEAM</p>
          <h1>Assignees</h1>
          <p className='muted'>
            Create people and share their private access link.
          </p>
        </div>
      </div>
      {copyError && (
        <div className='alert error'>
          {copyError}
          <button onClick={() => setCopyError('')}>Dismiss</button>
        </div>
      )}
      {created && (
        <div className='link-card'>
          <div>
            <b>Public link created for {created.assignee.name}</b>
            <p>
              Share this link with the assignee. You can copy it again from the
              team directory at any time.
            </p>
            <code>{created.publicUrl}</code>
          </div>
          <div className='link-actions'>
            <button className='button primary' onClick={() => void copyLink()}>
              {copied ? 'Copied' : 'Copy link'}
            </button>
            <button className='text-button' onClick={onDismiss}>
              Dismiss
            </button>
          </div>
        </div>
      )}
      <div className='two-column'>
        <section className='panel'>
          <div className='panel-heading'>
            <div>
              <h2>New assignee</h2>
              <p className='muted'>Add a member to your ministry team.</p>
            </div>
          </div>
          <form onSubmit={onCreate} className='form-stack'>
            <label>
              Full name
              <input
                name='name'
                placeholder='e.g. Jordan Mensah'
                maxLength={120}
                required
              />
            </label>
            <label>
              Position in ministry
              <select name='position' required defaultValue=''>
                <option value='' disabled>
                  Select a position
                </option>
                {positions.map((position) => (
                  <option key={position}>{position}</option>
                ))}
              </select>
            </label>
            <button className='button primary'>Create assignee</button>
          </form>
        </section>
        <section className='panel'>
          <div className='panel-heading'>
            <div>
              <h2>Team directory</h2>
              <p className='muted'>
                {assignees.length}{' '}
                {assignees.length === 1 ? 'person' : 'people'}
              </p>
            </div>
          </div>
          {assignees.length === 0 ? (
            <EmptyState
              title='Your team is waiting'
              text='New assignees will appear here.'
            />
          ) : (
            <div className='people-list'>
              {assignees.map((person) => (
                <div className='person-row' key={person._id}>
                  <button
                    type='button'
                    className='person-select person-info'
                    aria-label={`View assignments for ${person.name}`}
                    disabled={!person._id}
                    onClick={() => {
                      if (person._id) onSelectAssignee(person._id)
                    }}
                  >
                    <span className='avatar'>
                      {person.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span>
                      <b>{person.name}</b>
                      <small>
                        {person.position} · {person.assignmentCount ?? 0}{' '}
                        assignments
                      </small>
                    </span>
                  </button>
                  <div className='person-actions'>
                    <button
                      className='icon-button'
                      onClick={() =>
                        setEditingId(
                          editingId === person._id
                            ? null
                            : (person._id ?? null),
                        )
                      }
                    >
                      {editingId === person._id ? 'Cancel' : 'Edit'}
                    </button>
                    <button
                      className='icon-button copy-link'
                      onClick={() => void copyAssigneeLink(person)}
                      disabled={!person.publicUrl}
                    >
                      {copiedAssigneeId === person._id ? 'Copied' : 'Copy link'}
                    </button>
                    <button
                      className='icon-button danger-text'
                      title={`Remove ${person.name}`}
                      onClick={() => onRemove(person._id!)}
                    >
                      Remove
                    </button>
                  </div>
                  {editingId === person._id && (
                    <form
                      className='person-edit-form'
                      onSubmit={(event) => {
                        event.preventDefault()
                        if (!person._id) return
                        const data = new FormData(event.currentTarget)
                        void onUpdate(
                          person._id,
                          String(data.get('name') ?? ''),
                          String(data.get('position') ?? ''),
                        ).then((updated) => {
                          if (updated) setEditingId(null)
                        })
                      }}
                    >
                      <label>
                        Full name
                        <input
                          name='name'
                          defaultValue={person.name}
                          maxLength={120}
                          required
                        />
                      </label>
                      <label>
                        Position in ministry
                        <select
                          name='position'
                          defaultValue={person.position}
                          required
                        >
                          {positions.map((position) => (
                            <option key={position}>{position}</option>
                          ))}
                        </select>
                      </label>
                      <button className='button primary'>Save changes</button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
