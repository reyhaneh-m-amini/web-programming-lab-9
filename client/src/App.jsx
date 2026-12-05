import { useEffect, useState } from 'react'
import { getBooks } from './api/books'
import './App.css'

function App() {
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadBooks() {
      try {
        const data = await getBooks()
        setBooks(data)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadBooks()
  }, [])

  return (
    <main className="app">
      <header>
        <h1>My Reading List</h1>
        <p>Keep track of the books you read and want to read.</p>
      </header>

      <section className="books-section">
        <h2>My Books</h2>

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
