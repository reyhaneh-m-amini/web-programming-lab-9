import { useState } from 'react'
import { addAuthor, deleteAuthor } from '../api/authors'
import ErrorMessage from './ErrorMessage'

function AuthorPanel({ authors, onChanged }) {
  const [name, setName] = useState('')
  const [born, setBorn] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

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
            <span>
              {author.name}
              {author.born && <small> (born {author.born})</small>}
            </span>
            <button type="button" onClick={() => handleDelete(author)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default AuthorPanel
