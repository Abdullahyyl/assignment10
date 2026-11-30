import { useState } from "react";
import { GENRES } from "./Filters.jsx";
import ErrorMessage from "./ErrorMessage.jsx";

// Used for both adding (book = null, POST) and editing (book given, PUT).
// The parent gives it a different `key` for each book so the fields reset.
export default function BookForm({ book, authors, submitting, error, onSubmit, onCancel }) {
  const [title, setTitle] = useState(book?.title ?? "");
  const [author, setAuthor] = useState(book?.author?.id ?? "");
  const [year, setYear] = useState(book ? String(book.year) : "");
  const [genre, setGenre] = useState(book?.genre ?? "other");
  const [read, setRead] = useState(book?.read ?? false);
  const [rating, setRating] = useState(book?.rating ? String(book.rating) : "");
  const [tags, setTags] = useState(book?.tags.join(", ") ?? "");

  function handleSubmit(event) {
    event.preventDefault();
    // no client-side validation of the values: the server decides and explains
    onSubmit({
      title,
      // empty fields are left out so the server answers "... is required"
      author: author || undefined,
      year: year === "" ? undefined : Number(year),
      genre,
      read,
      rating: read && rating !== "" ? Number(rating) : null,
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    });
  }

  function handleReadChange(checked) {
    setRead(checked);
    if (!checked) setRating(""); // a rating needs read = true
  }

  return (
    <form className="book-form" onSubmit={handleSubmit}>
      <h2>{book ? `Edit "${book.title}"` : "Add a book"}</h2>
      <input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <select value={author} onChange={(e) => setAuthor(e.target.value)}>
        <option value="">Choose an author</option>
        {authors.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
      <input
        type="number"
        placeholder="Year"
        value={year}
        onChange={(e) => setYear(e.target.value)}
      />
      <select value={genre} onChange={(e) => setGenre(e.target.value)}>
        {GENRES.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
      <label>
        <input
          type="checkbox"
          checked={read}
          onChange={(e) => handleReadChange(e.target.checked)}
        />
        Read
      </label>
      <select value={rating} disabled={!read} onChange={(e) => setRating(e.target.value)}>
        <option value="">No rating</option>
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>

      <input
        placeholder="Tags, comma separated"
        value={tags}
        onChange={(e) => setTags(e.target.value)}
      />

      <ErrorMessage error={error} />

      <div className="form-buttons">
        <button type="submit" disabled={submitting}>
          {submitting ? "Saving..." : book ? "Save changes" : "Add book"}
        </button>
        {book && (
          <button type="button" disabled={submitting} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
