import type { FormEvent } from 'react'
import type { Assignee, Category } from '../api'

export default function CreateAssignmentPage({
  assignees,
  categories,
  onCreate,
  onCancel,
}: {
  assignees: Assignee[]
  categories: Category[]
  onCreate: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
}) {
  return (
    <>
      <div className='page-heading'>
        <div>
          <p className='eyebrow'>TASK COORDINATION</p>
          <h1>Create assignment</h1>
          <p className='muted'>
            Give work to one or more people. Each person reports separately.
          </p>
        </div>
        <button className='button secondary' onClick={onCancel}>
          View assignments
        </button>
      </div>
      <section className='panel create-assignment-panel'>
        <form onSubmit={onCreate} className='form-stack'>
          <label>
            Assignment title
            <input
              name='title'
              placeholder='What needs to be done?'
              required
              maxLength={160}
            />
          </label>
          <label>
            Details
            <textarea
              name='description'
              rows={3}
              placeholder='Add instructions or useful context'
              maxLength={5000}
            />
          </label>
          <label>
            Category
            <select name='categoryId' required defaultValue=''>
              <option value='' disabled>
                Select category
              </option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className='assignee-picker'>
            <legend>
              Assign to <span>(select one or more)</span>
            </legend>
            {assignees.length === 0 ? (
              <p className='muted'>
                Create an assignee before making an assignment.
              </p>
            ) : (
              assignees.map((person) => (
                <label className='check-row' key={person._id}>
                  <input
                    type='checkbox'
                    name='assigneeIds'
                    value={person._id}
                  />
                  <span>
                    <b>{person.name}</b>
                    <small>{person.position}</small>
                  </span>
                </label>
              ))
            )}
          </fieldset>
          <div className='create-actions'>
            <button
              className='button secondary'
              type='button'
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              className='button primary'
              disabled={!assignees.length || !categories.length}
            >
              Create assignment
            </button>
          </div>
          {!categories.length && (
            <small className='field-hint'>Create a category first.</small>
          )}
        </form>
      </section>
    </>
  )
}
