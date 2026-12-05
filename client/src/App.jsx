
import { useEffect, useState } from 'react'
import { getBooks } from './api/books'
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
  }, [search, genre, read, sort, order])

  return (
    <main className="app">
      <header>
        <h1>My Reading List</h1>
        <p>Keep track of the books you read and want to read.</p>
      </header>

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
        {error && <p>{error}</p>}

        {!loading && !error && books.length === 0 && (
          <p>No books found.</p>
        )}

        {!loading && !error && (
          <div className="books-list">
            {books.map((book) => (
              <div className="book-item" key={book.id}>
                <div>
                  <h3>{book.title}</h3>
                  <p>{book.author}</p>
                </div>

                <span className="book-genre">{book.genre}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

export default App
