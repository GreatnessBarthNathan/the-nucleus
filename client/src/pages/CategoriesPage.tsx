import { useState, type FormEvent } from 'react'
import type { Category } from '../api'
import { EmptyState } from '../components/DashboardUI'

export default function CategoriesPage({
  categories,
  onCreate,
  onUpdate,
  onRemove,
  onSelectCategory,
}: {
  categories: Category[]
  onCreate: (event: FormEvent<HTMLFormElement>) => void
  onUpdate: (id: string, name: string) => Promise<boolean>
  onRemove: (id: string) => void
  onSelectCategory: (id: string) => void
}) {
  const [editingId, setEditingId] = useState<string | null>(null)
  return (
    <>
      <div className='page-heading'>
        <div>
          <p className='eyebrow'>ORGANIZE YOUR WORK</p>
          <h1>Categories</h1>
          <p className='muted'>Every assignment belongs to a category.</p>
        </div>
      </div>
      <div className='two-column'>
        <section className='panel'>
          <div className='panel-heading'>
            <div>
              <h2>New category</h2>
              <p className='muted'>
                Use a clear name your team will recognize.
              </p>
            </div>
          </div>
          <form onSubmit={onCreate} className='form-stack'>
            <label>
              Category name
              <input
                name='name'
                placeholder='e.g. Community outreach'
                maxLength={80}
                required
              />
            </label>
            <button className='button primary'>Create category</button>
          </form>
        </section>
        <section className='panel'>
          <div className='panel-heading'>
            <div>
              <h2>All categories</h2>
              <p className='muted'>{categories.length} categories</p>
            </div>
          </div>
          {categories.length === 0 ? (
            <EmptyState
              title='No categories yet'
              text='Create the first category to organize assignments.'
            />
          ) : (
            <div className='people-list'>
              {categories.map((category) => (
                <div className='category-row' key={category._id}>
                  <button
                    className='category-select'
                    aria-label={`View assignments in ${category.name}`}
                    onClick={() => onSelectCategory(category._id)}
                  >
                    <span className='category-icon'>
                      {category.name.slice(0, 1).toUpperCase()}
                    </span>
                    <b>{category.name}</b>
                  </button>
                  <button
                    className='icon-button'
                    onClick={() => setEditingId(editingId === category._id ? null : category._id)}
                  >
                    {editingId === category._id ? 'Cancel' : 'Edit'}
                  </button>
                  <button
                    className='icon-button danger-text'
                    onClick={() => onRemove(category._id)}
                  >
                    Remove
                  </button>
                  {editingId === category._id && (
                    <form
                      className='category-edit-form'
                      onSubmit={(event) => {
                        event.preventDefault()
                        const data = new FormData(event.currentTarget)
                        void onUpdate(category._id, String(data.get('name') ?? ''))
                          .then((updated) => {
                            if (updated) setEditingId(null)
                          })
                      }}
                    >
                      <label>
                        Category name
                        <input name='name' defaultValue={category.name} maxLength={80} required />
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
