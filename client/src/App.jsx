import { useEffect, useState } from 'react'
import { getBooks, getStats, addBook, replaceBook, updateBook, deleteBook } from './api/books'
import { getAuthors } from './api/authors'
import StatsPanel from './components/StatsPanel'
import BookForm from './components/BookForm'
import { emptyForm, bookToForm, formToBook } from './bookFormHelpers'
import AuthorPanel from './components/AuthorPanel'
import BookItem from './components/BookItem'
import ErrorMessage from './components/ErrorMessage'
import './App.css'

function App() {
  const [books, setBooks] = useState([])
  const [total, setTotal] = useState(0)
  const [authors, setAuthors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [search, setSearch] = useState('')
  const [genre, setGenre] = useState('')
  const [read, setRead] = useState('')
  const [sort, setSort] = useState('createdAt')
  const [order, setOrder] = useState('asc')

  const [stats, setStats] = useState(null)
  const [statsError, setStatsError] = useState('')

  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [formError, setFormError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  function refresh() {
    setRefreshKey((previous) => previous + 1)
  }

  useEffect(() => {
    const controller = new AbortController()

    async function loadAuthors() {
      try {
        setAuthors(await getAuthors(controller.signal))
      } catch (err) {
        if (err.name !== 'AbortError') setError(err)
      }
    }

    loadAuthors()
    return () => controller.abort()
  }, [refreshKey])

  useEffect(() => {
    async function loadStats() {
      try {
        setStats(await getStats())
        setStatsError('')
      } catch (err) {
        setStatsError(err.message)
      }
    }

    loadStats()
  }, [refreshKey])

  useEffect(() => {
    const controller = new AbortController()

    async function loadBooks() {
      setLoading(true)
      setError(null)

      try {
        const params = { q: search, genre, read, sort, order }

        Object.keys(params).forEach((key) => {
          if (params[key] === '') delete params[key]
        })

        const data = await getBooks(params, controller.signal)
        setBooks(data.books)
        setTotal(data.total)
      } catch (err) {
        if (err.name !== 'AbortError') setError(err)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadBooks()
    return () => controller.abort()
  }, [search, genre, read, sort, order, refreshKey])

  function clearForm() {
    setForm(emptyForm)
    setEditingId(null)
    setFormError(null)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError(null)
    setSubmitting(true)

    try {
      const bookData = formToBook(form)

      if (editingId === null) {
        await addBook(bookData)
      } else {
        await replaceBook(editingId, bookData)
      }

      clearForm()
      refresh()
    } catch (err) {
      setFormError(err)
    } finally {
      setSubmitting(false)
    }
  }

  function handleEdit(book) {
    setEditingId(book.id)
    setForm(bookToForm(book))
    setFormError(null)
  }

  async function handleToggleRead(book) {
    try {
      await updateBook(book.id, {
        read: !book.read,
        rating: book.read ? null : book.rating
      })
      refresh()
    } catch (err) {
      setError(err)
    }
  }

  async function handleRatingChange(book, newRating) {
    try {
      await updateBook(book.id, { rating: newRating === '' ? null : Number(newRating) })
      refresh()
    } catch (err) {
      setError(err)
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Are you sure you want to delete this book?')) return

    try {
      await deleteBook(id)
      if (editingId === id) clearForm()
      refresh()
    } catch (err) {
      setError(err)
    }
  }

  return (
    <main className="app">
      <header>
        <h1>My Reading List</h1>
        <p>Keep track of the books you read and want to read.</p>
      </header>

      <StatsPanel stats={stats} error={statsError} />

      <AuthorPanel authors={authors} onChanged={refresh} />

      <section className="add-book-section">
        <h2>{editingId === null ? 'Add a New Book' : 'Edit Book'}</h2>

        <BookForm
          form={form}
          onChange={setForm}
          authors={authors}
          editing={editingId !== null}
          submitting={submitting}
          error={formError}
          onSubmit={handleSubmit}
          onCancel={clearForm}
        />
      </section>

      <section className="books-section">
        <h2>My Books ({total})</h2>

        <div className="filters">
          <input
            type="text"
            placeholder="Search by title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="">All Genres</option>
            <option value="fiction">Fiction</option>
            <option value="non-fiction">Non-fiction</option>
            <option value="science">Science</option>
            <option value="history">History</option>
            <option value="fantasy">Fantasy</option>
            <option value="other">Other</option>
          </select>

          <select value={read} onChange={(e) => setRead(e.target.value)}>
            <option value="">All Books</option>
            <option value="true">Read</option>
            <option value="false">Unread</option>
          </select>

          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="createdAt">Default</option>
            <option value="title">Title</option>
            <option value="year">Year</option>
            <option value="rating">Rating</option>
          </select>

          <select value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </div>

        {loading && <p>Loading books...</p>}
        <ErrorMessage error={error} />

        {!loading && !error && books.length === 0 && <p>No books found.</p>}

        {!loading && !error && (
          <div className="books-list">
            {books.map((book) => (
              <BookItem
                key={book.id}
                book={book}
                onToggleRead={handleToggleRead}
                onRatingChange={handleRatingChange}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

export default App
