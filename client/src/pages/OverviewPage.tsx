import type { Assignee, AssignmentSummary } from '../api'
import { AssignmentRow, EmptyState, Reveal, Stat } from '../components/DashboardUI'

export default function OverviewPage({
  summary,
  assignees,
  onTab,
}: {
  summary: AssignmentSummary
  assignees: Assignee[]
  onTab: (
    tab:
      | 'overview'
      | 'people'
      | 'assignments'
      | 'new-assignment'
      | 'categories',
  ) => void
}) {
  return (
    <>
      <Reveal className='overview-hero reveal-hero'>
        <div className='hero-copy'>
          <p className='eyebrow'>ASSIGNMENTS AT A GLANCE</p>
          {/* <h1>Good day, team.</h1> */}
          <p>
            Bring every assignment into focus and keep meaningful work moving
            forward.
          </p>
          <button
            className='button primary'
            onClick={() => onTab('new-assignment')}
          >
            + New assignment
          </button>
        </div>
        <span className='hero-caption'>
          Hebrews 6:10 - For God is not unrighteous to forget your work and
          labour of love...
        </span>
      </Reveal>
      <Reveal className='reveal-stats'>
        <div className='stats-grid'>
          <Stat
            label='Active assignees'
            value={assignees.length}
            detail='People in your workspace'
          />
          <Stat
            label='Assignments'
            value={summary.totalAssignments}
            detail='All time'
          />
          <Stat
            label='Reports received'
            value={summary.completedReports}
            detail={`of ${summary.totalReports} assigned tasks`}
          />
          <Stat
            label='Categories'
            value={summary.categoriesInUse}
            detail='In use'
          />
        </div>
      </Reveal>
      <Reveal>
        <section className='panel'>
          <div className='panel-heading'>
            <div>
              <h2>Recent assignments</h2>
              <p className='muted'>Track progress from your team.</p>
            </div>
            <button
              className='text-button'
              onClick={() => onTab('assignments')}
            >
              View all
            </button>
          </div>
          {summary.recentAssignments.length === 0 ? (
            <EmptyState
              title='No assignments yet'
              text='Create an assignment to get started.'
            />
          ) : (
            <div className='assignment-list'>
              {summary.recentAssignments.map((assignment) => (
                <AssignmentRow key={assignment._id} assignment={assignment} />
              ))}
            </div>
          )}
        </section>
      </Reveal>
    </>
  )
}
