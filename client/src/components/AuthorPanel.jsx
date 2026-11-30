import { useState } from "react";
import ErrorMessage from "./ErrorMessage.jsx";

// Add and delete authors. onAdd resolves to true when the server confirmed.
export default function AuthorPanel({ authors, error, busy, onAdd, onDelete }) {
  const [name, setName] = useState("");
  const [born, setBorn] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const author = born === "" ? { name } : { name, born: Number(born) };
    if (await onAdd(author)) {
      setName("");
      setBorn("");
    }
  }

  return (
    <section className="panel">
      <h2>Authors</h2>
      <ul className="author-list">
        {authors.map((author) => (
          <li key={author.id}>
            <span>
              {author.name}
              {author.born ? ` (${author.born})` : ""}
            </span>
            <button type="button" disabled={busy} onClick={() => onDelete(author)}>
              Delete
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} className="author-form">
        <input placeholder="Author name" value={name} onChange={(e) => setName(e.target.value)} />
        <input
          type="number"
          placeholder="Born (optional)"
          value={born}
          onChange={(e) => setBorn(e.target.value)}
        />
        <button type="submit" disabled={busy}>
          Add author
        </button>
      </form>
      <ErrorMessage error={error} />
    </section>
  );
}
