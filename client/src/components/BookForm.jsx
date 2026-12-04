import ErrorMessage from './ErrorMessage.jsx'

function BookForm({ form, onChange, authors, editing, submitting, error, onSubmit, onCancel }) {
  function setField(field, value) {
    onChange({ ...form, [field]: value })
  }

  return (
    <form className="book-form" onSubmit={onSubmit}>
      <input
        type="text"
        placeholder="Book title"
        value={form.title}
        onChange={(e) => setField('title', e.target.value)}
        required
        maxLength="100"
      />

      <select
        value={form.author}
        onChange={(e) => setField('author', e.target.value)}
        required
      >
        <option value="">Choose an author</option>
        {authors.map((author) => (
          <option key={author.id} value={author.id}>
            {author.name}
          </option>
        ))}
      </select>

      <input
        type="number"
        placeholder="Publication year"
        value={form.year}
        onChange={(e) => setField('year', e.target.value)}
        required
        min="1000"
        max={new Date().getFullYear()}
      />

      <select value={form.genre} onChange={(e) => setField('genre', e.target.value)}>
        <option value="fiction">Fiction</option>
        <option value="non-fiction">Non-fiction</option>
        <option value="science">Science</option>
        <option value="history">History</option>
        <option value="fantasy">Fantasy</option>
        <option value="other">Other</option>
      </select>

      <input
        type="text"
        placeholder="Tags, separated by commas (max 5)"
        value={form.tags}
        onChange={(e) => setField('tags', e.target.value)}
      />

      <label className="read-checkbox">
        <input
          type="checkbox"
          checked={form.read}
          onChange={(e) =>
            onChange({
              ...form,
              read: e.target.checked,
              rating: e.target.checked ? form.rating : ''
            })
          }
        />
        I have read this book
      </label>

      {form.read && (
        <select value={form.rating} onChange={(e) => setField('rating', e.target.value)}>
          <option value="">No rating</option>
          <option value="1">1 Star</option>
          <option value="2">2 Stars</option>
          <option value="3">3 Stars</option>
          <option value="4">4 Stars</option>
          <option value="5">5 Stars</option>
        </select>
      )}

      <ErrorMessage error={error} />

      <button type="submit" disabled={submitting}>
        {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Add Book'}
      </button>

      {editing && (
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      )}
    </form>
  )
}

export default BookForm
