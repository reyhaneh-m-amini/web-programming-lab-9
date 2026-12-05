
import { useEffect, useState } from 'react'
import {
  getBooks,
  getStats,
  addBook,
  replaceBook,
  updateBook,
  deleteBook
} from './api/books'
import './App.css'

function App() {
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [genre, setGenre] = useState('')
  const [read, setRead] = useState('')
  const [sort, setSort] = useState('id')
  const [order, setOrder] = useState('asc')

  const [stats, setStats] = useState(null)
  const [statsError, setStatsError] = useState('')

  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [year, setYear] = useState('')
  const [bookGenre, setBookGenre] = useState('fiction')
  const [bookRead, setBookRead] = useState(false)
  const [rating, setRating] = useState('')

  const [editingId, setEditingId] = useState(null)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    async function loadStats() {
      try {
        const data = await getStats()
        setStats(data)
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
      setError('')

      try {
        const params = {
          q: search,
          genre,
          read,
          sort,
          order
        }

        Object.keys(params).forEach((key) => {
          if (params[key] === '') {
            delete params[key]
          }
        })

        const data = await getBooks(params, controller.signal)
        setBooks(data)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadBooks()

    return () => {
      controller.abort()
    }
  }, [search, genre, read, sort, order, refreshKey])

  function clearForm() {
    setTitle('')
    setAuthor('')
    setYear('')
    setBookGenre('fiction')
    setBookRead(false)
    setRating('')
    setEditingId(null)
    setFormError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)

    const bookData = {
      title,
      author,
      year: Number(year),
      genre: bookGenre,
      read: bookRead,
      rating: bookRead && rating !== '' ? Number(rating) : null
    }

    try {
      if (editingId === null) {
        await addBook(bookData)
      } else {
        await replaceBook(editingId, bookData)
      }

      clearForm()
      setRefreshKey((previous) => previous + 1)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  function handleEdit(book) {
    setEditingId(book.id)
    setTitle(book.title)
    setAuthor(book.author)
    setYear(String(book.year))
    setBookGenre(book.genre)
    setBookRead(book.read)
    setRating(book.rating === null ? '' : String(book.rating))
    setFormError('')
  }

  async function handleToggleRead(book) {
    try {
      await updateBook(book.id, {
        read: !book.read,
        rating: book.read ? null : book.rating
      })

      setRefreshKey((previous) => previous + 1)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleRatingChange(book, newRating) {
    try {
      await updateBook(book.id, {
        rating: newRating === '' ? null : Number(newRating)
      })

      setRefreshKey((previous) => previous + 1)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(id) {
    const confirmed = window.confirm('Are you sure you want to delete this book?')

    if (!confirmed) {
      return
    }

    try {
      await deleteBook(id)

      if (editingId === id) {
        clearForm()
      }

      setRefreshKey((previous) => previous + 1)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <main className="app">
      <header>
        <h1>My Reading List</h1>
        <p>Keep track of the books you read and want to read.</p>
      </header>

      <section className="stats-section">
        <h2>Library Overview</h2>

        {statsError && <p>{statsError}</p>}
        {!stats && !statsError && <p>Loading statistics...</p>}

        {stats && (
          <>
            <div className="stats-list">
              <div className="stat-item">
                <span>Total Books</span>
                <strong>{stats.total}</strong>
              </div>

              <div className="stat-item">
                <span>Read</span>
                <strong>{stats.read}</strong>
              </div>

              <div className="stat-item">
                <span>Unread</span>
                <strong>{stats.unread}</strong>
              </div>

              <div className="stat-item">
                <span>Average Rating</span>
                <strong>
                  {stats.averageRating === null ? 'N/A' : stats.averageRating}
                </strong>
              </div>
            </div>

            <div className="genre-stats">
              <h3>Books by Genre</h3>

              {Object.entries(stats.byGenre).map(([genre, count]) => (
                <p key={genre}>
                  {genre}: <strong>{count}</strong>
                </p>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="add-book-section">
        <h2>{editingId === null ? 'Add a New Book' : 'Edit Book'}</h2>

        <form className="book-form" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Book title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength="1"
            maxLength="100"
          />

          <input
            type="text"
            placeholder="Author"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            required
            minLength="1"
            maxLength="100"
          />

          <input
            type="number"
            placeholder="Publication year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            required
            min="1000"
            max={new Date().getFullYear()}
          />

          <select
            value={bookGenre}
            onChange={(e) => setBookGenre(e.target.value)}
          >
            <option value="fiction">Fiction</option>
            <option value="non-fiction">Non-fiction</option>
            <option value="science">Science</option>
            <option value="history">History</option>
            <option value="fantasy">Fantasy</option>
            <option value="other">Other</option>
          </select>

          <label className="read-checkbox">
            <input
              type="checkbox"
              checked={bookRead}
              onChange={(e) => {
                setBookRead(e.target.checked)

                if (!e.target.checked) {
                  setRating('')
                }
              }}
            />
            I have read this book
          </label>

          {bookRead && (
            <select
              value={rating}
              onChange={(e) => setRating(e.target.value)}
            >
              <option value="">No rating</option>
              <option value="1">1 Star</option>
              <option value="2">2 Stars</option>
              <option value="3">3 Stars</option>
              <option value="4">4 Stars</option>
              <option value="5">5 Stars</option>
            </select>
          )}

          {formError && <p className="form-error">{formError}</p>}

          <button type="submit" disabled={submitting}>
            {submitting
              ? 'Saving...'
              : editingId === null
                ? 'Add Book'
                : 'Save Changes'}
          </button>

          {editingId !== null && (
            <button type="button" onClick={clearForm}>
              Cancel
            </button>
          )}
        </form>
      </section>

      <section className="books-section">
        <h2>My Books</h2>

        <div className="filters">
          <input
            type="text"
            placeholder="Search by title or author"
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
            <option value="id">Default</option>
            <option value="title">Title</option>
            <option value="author">Author</option>
            <option value="year">Year</option>
            <option value="rating">Rating</option>
          </select>

          <select value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </div>

        {loading && <p>Loading books...</p>}
        {error && <p className="form-error">{error}</p>}

        {!loading && !error && books.length === 0 && (
          <p>No books found.</p>
        )}

        {!loading && !error && (
          <div className="books-list">
            {books.map((book) => (
              <div className="book-item" key={book.id}>
                <div className="book-info">
                  <h3>{book.title}</h3>
                  <p>{book.author}</p>
                  <p>{book.year}</p>
                  <span className="book-genre">{book.genre}</span>

                  <p>{book.read ? 'Read' : 'Unread'}</p>

                  {book.read && (
                    <select
                      value={book.rating === null ? '' : book.rating}
                      onChange={(e) => handleRatingChange(book, e.target.value)}
                    >
                      <option value="">No rating</option>
                      <option value="1">1 Star</option>
                      <option value="2">2 Stars</option>
                      <option value="3">3 Stars</option>
                      <option value="4">4 Stars</option>
                      <option value="5">5 Stars</option>
                    </select>
                  )}
                </div>

                <div className="book-actions">
                  <button onClick={() => handleToggleRead(book)}>
                    Mark as {book.read ? 'Unread' : 'Read'}
                  </button>

                  <button onClick={() => handleEdit(book)}>
                    Edit
                  </button>

                  <button onClick={() => handleDelete(book.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

export default App
