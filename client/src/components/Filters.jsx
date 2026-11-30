export const GENRES = ["fiction", "non-fiction", "science", "history", "fantasy", "other"];

// Controlled filter bar: never mutates `filters`, always reports a new object
export default function Filters({ filters, authors, onChange }) {
  function update(key, value) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <div className="filters">
      <input
        type="search"
        placeholder="Search title"
        value={filters.q}
        onChange={(e) => update("q", e.target.value)}
      />
      <select value={filters.author} onChange={(e) => update("author", e.target.value)}>
        <option value="">All authors</option>
        {authors.map((author) => (
          <option key={author.id} value={author.id}>
            {author.name}
          </option>
        ))}
      </select>
      <select value={filters.genre} onChange={(e) => update("genre", e.target.value)}>
        <option value="">All genres</option>
        {GENRES.map((genre) => (
          <option key={genre} value={genre}>
            {genre}
          </option>
        ))}
      </select>
      <select value={filters.read} onChange={(e) => update("read", e.target.value)}>
        <option value="">Read and unread</option>
        <option value="true">Read</option>
        <option value="false">Unread</option>
      </select>
      <select value={filters.sort} onChange={(e) => update("sort", e.target.value)}>
        <option value="">Sort: date added</option>
        <option value="title">Sort: title</option>
        <option value="year">Sort: year</option>
        <option value="rating">Sort: rating</option>
      </select>
      <select value={filters.order} onChange={(e) => update("order", e.target.value)}>
        <option value="asc">Ascending</option>
        <option value="desc">Descending</option>
      </select>
    </div>
  );
}
