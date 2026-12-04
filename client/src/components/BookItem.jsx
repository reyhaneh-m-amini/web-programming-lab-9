function BookItem({ book, onToggleRead, onRatingChange, onEdit, onDelete }) {
  return (
    <div className="book-item">
      <div className="book-info">
        <h3>{book.title}</h3>
        <p>{book.author.name}</p>
        <p>{book.year}</p>
        <span className="book-genre">{book.genre}</span>

        {book.tags.length > 0 && (
          <p className="tags">
            {book.tags.map((tag) => (
              <span className="tag" key={tag}>
                #{tag}
              </span>
            ))}
          </p>
        )}

        <p>{book.read ? 'Read' : 'Unread'}</p>

        {book.read && (
          <select
            value={book.rating === null ? '' : book.rating}
            onChange={(e) => onRatingChange(book, e.target.value)}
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
        <button onClick={() => onToggleRead(book)}>Mark as {book.read ? 'Unread' : 'Read'}</button>
        <button onClick={() => onEdit(book)}>Edit</button>
        <button onClick={() => onDelete(book.id)}>Delete</button>
      </div>
    </div>
  )
}

export default BookItem
