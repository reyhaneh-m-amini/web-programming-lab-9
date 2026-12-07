import { useState } from 'react'
import { addAuthor, deleteAuthor, updateAuthor } from '../api/authors'
import ErrorMessage from './ErrorMessage'

// Only an administrator is shown the rename and delete buttons. This mirrors the server's
// rule: a request sent anyway is answered with 403 and its message is displayed.
function AuthorPanel({ authors, isAdmin, onChanged }) {
  const [name, setName] = useState('')
  const [born, setBorn] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')

  async function handleAdd(e) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      await addAuthor({ name, ...(born !== '' && { born: Number(born) }) })
      setName('')
      setBorn('')
      onChanged()
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(author) {
    if (!window.confirm(`Delete ${author.name}?`)) return
    setError(null)

    try {
      await deleteAuthor(author.id)
      onChanged()
    } catch (err) {
      // e.g. the server's 409: the author still has books
      setError(err)
    }
  }

  async function handleRename(e) {
    e.preventDefault()
    setError(null)

    try {
      await updateAuthor(editingId, { name: editName })
      setEditingId(null)
      onChanged()
    } catch (err) {
      setError(err)
    }
  }

  return (
    <section className="authors-section">
      <h2>Authors</h2>

      <form className="author-form" onSubmit={handleAdd}>
        <input
          type="text"
          placeholder="Author name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength="100"
        />
        <input
          type="number"
          placeholder="Born (optional)"
          value={born}
          onChange={(e) => setBorn(e.target.value)}
          min="1000"
          max={new Date().getFullYear()}
        />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Adding...' : 'Add Author'}
        </button>
      </form>

      <ErrorMessage error={error} />

      {authors.length === 0 && <p>No authors yet.</p>}

      <ul className="author-list">
        {authors.map((author) => (
          <li key={author.id}>
            {editingId === author.id ? (
              <form className="author-form" onSubmit={handleRename}>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  maxLength="100"
                />
                <button type="submit">Save</button>
                <button type="button" onClick={() => setEditingId(null)}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <span>
                  {author.name}
                  {author.born && <small> (born {author.born})</small>}
                </span>
                {isAdmin && (
                  <span className="author-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(author.id)
                        setEditName(author.name)
                      }}
                    >
                      Rename
                    </button>
                    <button type="button" onClick={() => handleDelete(author)}>
                      Delete
                    </button>
                  </span>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default AuthorPanel
