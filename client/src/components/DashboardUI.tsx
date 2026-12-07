import { type ReactNode, useEffect, useRef } from 'react'
import type { Assignment } from '../api'

type SidebarIconName =
  | 'overview'
  | 'cpo-sop'
  | 'people'
  | 'assignments'
  | 'create'
  | 'categories'
  | 'settings'
  | 'signout'

export function SidebarIcon({ name }: { name: SidebarIconName }) {
  const paths: Record<SidebarIconName, ReactNode> = {
    overview: (
      <>
        <rect x='3.5' y='3.5' width='7' height='7' rx='1.5' />
        <rect x='13.5' y='3.5' width='7' height='7' rx='1.5' />
        <rect x='3.5' y='13.5' width='7' height='7' rx='1.5' />
        <rect x='13.5' y='13.5' width='7' height='7' rx='1.5' />
      </>
    ),
    'cpo-sop': (
      <>
        <path d='M6 3.5h9l3 3v14H6z' />
        <path d='M15 3.5v3h3M9 10h6M9 13.5h6M9 17h4' />
      </>
    ),
    people: (
      <>
        <path d='M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20' />
        <circle cx='9.5' cy='7' r='4' />
        <path d='M17 11a4 4 0 0 0 0-8M21 20v-1.5a4 4 0 0 0-3-3.87' />
      </>
    ),
    assignments: (
      <>
        <rect x='5' y='4.5' width='14' height='17' rx='2' />
        <path d='M9 4.5V3h6v1.5M8.5 10h7M8.5 14h7M8.5 18h4' />
      </>
    ),
    create: (
      <>
        <rect x='4' y='3.5' width='13' height='17' rx='2' />
        <path d='M8 8h5M8 12h5M8 16h2M19 13v7M15.5 16.5h7' />
      </>
    ),
    categories: (
      <>
        <path d='M20.5 13 13 20.5a2.1 2.1 0 0 1-3 0L3.5 14a2.1 2.1 0 0 1 0-3L11 3.5h7.5a2 2 0 0 1 2 2z' />
        <circle cx='16' cy='8' r='1.3' />
      </>
    ),
    settings: (
      <>
        <circle cx='12' cy='12' r='3' />
        <path d='M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.08-.02a1.7 1.7 0 0 0-1.78.5l-.06.06h-3.4l-.02-.08a1.7 1.7 0 0 0-1.35-1.35l-.08-.02-1.7-2.94.06-.06A1.7 1.7 0 0 0 10 14.1v-.1a1.7 1.7 0 0 0-1.1-1.6l-.08-.03V9.03l.08-.03A1.7 1.7 0 0 0 10 7.4v-.1a1.7 1.7 0 0 0-.34-1.88L9.6 5.36l1.7-2.94.08.02a1.7 1.7 0 0 0 1.78-.5l.06-.06h3.4l.02.08a1.7 1.7 0 0 0 1.35 1.35l.08.02 1.7 2.94-.06.06A1.7 1.7 0 0 0 19.4 8.2v.1a1.7 1.7 0 0 0 1.1 1.6l.08.03v3.34l-.08.03A1.7 1.7 0 0 0 19.4 15Z' />
      </>
    ),
    signout: (
      <>
        <path d='M10 17l5-5-5-5M15 12H3' />
        <path d='M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6' />
      </>
    ),
  }
  return (
    <svg
      className='nav-icon'
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.7'
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden='true'
    >
      {paths[name]}
    </svg>
  )
}

export function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const target = element.current
    if (!target) return
    if (!('IntersectionObserver' in window)) {
      target.classList.add('is-visible')
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          target.classList.add('is-visible')
          observer.unobserve(target)
        }
      },
      { threshold: 0.12 },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      ref={element}
      className={`reveal ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

export function Stat({
  label,
  value,
  detail,
}: {
  label: string
  value: number
  detail: string
}) {
  return (
    <div className='stat-card'>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  )
}

export function AssignmentRow({ assignment }: { assignment: Assignment }) {
  const done = assignment.participants.filter((p) => p.completedAt).length
  const category =
    typeof assignment.category === 'string'
      ? 'Assignment'
      : assignment.category.name
  return (
    <article className='assignment-row'>
      <div className='task-mark'>{category.slice(0, 1).toUpperCase()}</div>
      <div className='task-main'>
        <b>{assignment.title}</b>
        <small>
          {category} · {assignment.participants.length}{' '}
          {assignment.participants.length === 1 ? 'person' : 'people'}
        </small>
      </div>
      <div className='task-progress'>
        <span
          className={
            done === assignment.participants.length
              ? 'status done'
              : 'status pending'
          }
        >
          {done === assignment.participants.length ? 'Complete' : 'In progress'}
        </span>
        <small>
          {done}/{assignment.participants.length} reports
        </small>
      </div>
    </article>
  )
}

export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className='empty-state'>
      <span className='empty-mark'>—</span>
      <b>{title}</b>
      <p>{text}</p>
    </div>
  )
}

export function NationFooter() {
  return (
    <footer className='nation-footer'>
      <strong>THE GOOD-LIFE NATION | CENTRAL PROCESSING OFFICE</strong>
      <span>...Overflow, Fulfilling Purpose, Glorifying God</span>
    </footer>
  )
}
