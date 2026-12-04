export const emptyForm = {
  title: '',
  author: '',
  year: '',
  genre: 'fiction',
  read: false,
  rating: '',
  tags: ''
}

// Turns a book coming from the server into the (string based) form state
export function bookToForm(book) {
  return {
    title: book.title,
    author: book.author.id,
    year: String(book.year),
    genre: book.genre,
    read: book.read,
    rating: book.rating === null ? '' : String(book.rating),
    tags: book.tags.join(', ')
  }
}

// Turns the form state into the body the API expects
export function formToBook(form) {
  return {
    title: form.title,
    author: form.author,
    year: Number(form.year),
    genre: form.genre,
    read: form.read,
    rating: form.read && form.rating !== '' ? Number(form.rating) : null,
    tags: form.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag !== '')
  }
}
