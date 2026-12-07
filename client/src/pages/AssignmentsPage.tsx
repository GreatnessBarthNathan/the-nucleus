import {
  displayDate,
  getAssigneeName,
  type Assignee,
  type Assignment,
  type Category,
} from '../api'
import { AssignmentRow, EmptyState } from '../components/DashboardUI'

export default function AssignmentsPage({
  assignments,
  total,
  page,
  pageCount,
  loading,
  onPageChange,
  categories,
  assignees,
  categoryFilter,
  assigneeFilter,
  onCategoryFilterChange,
  onAssigneeFilterChange,
  onNew,
}: {
  assignments: Assignment[]
  total: number
  page: number
  pageCount: number
  loading: boolean
  onPageChange: (page: number) => void
  categories: Category[]
  assignees: Assignee[]
  categoryFilter: string
  assigneeFilter: string
  onCategoryFilterChange: (value: string) => void
  onAssigneeFilterChange: (value: string) => void
  onNew: () => void
}) {
  return (
    <>
      <div className='page-heading'>
        <div>
          <p className='eyebrow'>TASK COORDINATION</p>
          <h1>Assignments</h1>
          <p className='muted'>
            Review active work, completion status, and individual reports.
          </p>
        </div>
        <button className='button primary' onClick={onNew}>
          + New assignment
        </button>
      </div>
      <section className='panel'>
        <div className='assignment-filters'>
          <label>
            Filter by category
            <select
              value={categoryFilter}
              onChange={(event) => onCategoryFilterChange(event.target.value)}
            >
              <option value=''>All categories</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Filter by assignee
            <select
              value={assigneeFilter}
              onChange={(event) => onAssigneeFilterChange(event.target.value)}
            >
              <option value=''>All assignees</option>
              {assignees.filter((person) => person._id).map((person) => (
                <option key={person._id} value={person._id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className='panel-heading'>
          <div>
            <h2>Assignment activity</h2>
            <p className='muted'>{total} total</p>
          </div>
        </div>
        {loading ? (
          <p className='muted'>Loading assignments...</p>
        ) : assignments.length === 0 ? (
          <EmptyState
            title={categoryFilter || assigneeFilter ? 'No matching assignments' : 'No assignments yet'}
            text={categoryFilter || assigneeFilter
              ? 'Try changing or clearing the selected filters.'
              : 'Create an assignment to see it here.'}
          />
        ) : (
          <div className='assignment-list'>
            {assignments.map((assignment) => (
              <div className='assignment-detail' key={assignment._id}>
                <AssignmentRow assignment={assignment} />
                <div className='report-list'>
                  {assignment.participants.map((participant, i) => (
                    <div
                      className='report-entry'
                      key={`${assignment._id}-${i}`}
                    >
                      <div>
                        <b>{getAssigneeName(participant.assignee)}</b>
                        <small>
                          {participant.completedAt
                            ? `Completed ${displayDate(participant.completedAt)}`
                            : `Assigned ${displayDate(participant.assignedAt)}`}
                        </small>
                      </div>
                      <p>{participant.report || 'No report submitted yet.'}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {total > 0 && (
          <nav className='pagination' aria-label='Assignment pages'>
            <button
              className='button secondary'
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1 || loading}
            >
              Previous
            </button>
            <span className='muted'>
              Page {page} of {pageCount}
            </span>
            <button
              className='button secondary'
              onClick={() => onPageChange(page + 1)}
              disabled={page >= pageCount || loading}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </>
  )
}
