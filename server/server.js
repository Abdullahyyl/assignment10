import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { Author, CASE_INSENSITIVE } from "./models/Author.js";
import { Book } from "./models/Book.js";
import {
  queryBooks,
  getAllBooks,
  getBookById,
  createBook,
  replaceBook,
  deleteBook,
} from "./booksStore.js";
import {
  parseId,
  isPlainObject,
  validateBook,
  pickBookFields,
  parseListQuery,
} from "./validate.js";

const app = express();
const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

// CORS: only the client's exact origin is allowed (never "*")
app.use(cors({ origin: CLIENT_ORIGIN }));
// Body parsing must come BEFORE the routes
app.use(express.json());

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

// The one place where database errors become HTTP errors. Every route reaches it:
// Express 5 forwards the rejected promise of an async handler to the error middleware.
function translateDbError(error) {
  if (error.name === "ValidationError") {
    const details = Object.values(error.errors).map((e) =>
      e.name === "CastError" ? `${e.path} has an invalid value` : e.message,
    );
    return { status: 400, body: { error: "Validation failed", details } };
  }
  if (error.name === "CastError") {
    return { status: 400, body: { error: `${error.path} has an invalid value` } };
  }
  if (error.code === 11000) {
    const message = error.keyPattern?.name
      ? "An author with this name already exists"
      : "A book with this title and author already exists";
    return { status: 409, body: { error: message } };
  }
  return null;
}

// Only known fields are copied, so "id", "_id", "createdAt" ... from a body are ignored
function pickFields(body, fields) {
  return Object.fromEntries(fields.filter((key) => key in body).map((key) => [key, body[key]]));
}

const AUTHOR_FIELDS = ["name", "born"];

// Body routes need a JSON object
function requireBody(req, res, next) {
  if (!isPlainObject(req.body)) return sendError(res, 400, "Request body must be a JSON object");
  next();
}

// --- Authors -----------------------------------------------------------

app.get("/api/authors", async (req, res) => {
  const authors = await Author.find().sort({ name: 1 }).collation(CASE_INSENSITIVE);
  res.json(authors);
});

app.get("/api/authors/:id", async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return sendError(res, 404, "Author not found");
  res.json(author);
});

app.post("/api/authors", requireBody, async (req, res) => {
  const author = await Author.create(pickFields(req.body, AUTHOR_FIELDS));
  res.status(201).location(`/api/authors/${author.id}`).json(author);
});

app.patch("/api/authors/:id", requireBody, async (req, res) => {
  const changes = pickFields(req.body, AUTHOR_FIELDS);
  if (Object.keys(changes).length === 0) {
    return sendError(res, 400, "Send at least one of: name, born");
  }
  const author = await Author.findById(req.params.id);
  if (!author) return sendError(res, 404, "Author not found");
  author.set(changes);
  await author.save();
  res.json(author);
});

app.delete("/api/authors/:id", async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return sendError(res, 404, "Author not found");
  // referential integrity is our job: MongoDB would happily delete the author
  if (await Book.exists({ author: author._id })) {
    return sendError(res, 409, "Cannot delete an author who still has books");
  }
  await author.deleteOne();
  res.status(204).end();
});

// --- Books -------------------------------------------------------------

app.get("/api/books", async (req, res) => {
  const parsed = parseListQuery(req.query);
  if (parsed.error) return sendError(res, 400, parsed.error);
  const books = await queryBooks(parsed.options);
  res.json(books);
});

app.get("/api/books/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, "id must be a positive integer");
  const book = await getBookById(id);
  if (!book) return sendError(res, 404, `Book ${id} not found`);
  res.json(book);
});

app.post("/api/books", async (req, res) => {
  if (!isPlainObject(req.body)) {
    return sendError(res, 400, "Request body must be a JSON object");
  }
  const { value, error } = validateBook(req.body);
  if (error) return sendError(res, 400, error);

  const result = await createBook(value);
  if (result.conflict) {
    return sendError(res, 409, "A book with this title and author already exists");
  }
  res.status(201).location(`/api/books/${result.book.id}`).json(result.book);
});

app.put("/api/books/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, "id must be a positive integer");
  if (!isPlainObject(req.body)) {
    return sendError(res, 400, "Request body must be a JSON object");
  }
  const { value, error } = validateBook(req.body);
  if (error) return sendError(res, 400, error);

  const result = await replaceBook(id, value);
  if (result.notFound) return sendError(res, 404, `Book ${id} not found`);
  if (result.conflict) {
    return sendError(res, 409, "A book with this title and author already exists");
  }
  res.json(result.book);
});

app.patch("/api/books/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, "id must be a positive integer");
  if (!isPlainObject(req.body)) {
    return sendError(res, 400, "Request body must be a JSON object");
  }
  const changes = pickBookFields(req.body);
  if (Object.keys(changes).length === 0) {
    return sendError(res, 400, "Send at least one of: title, author, year, genre, read, rating");
  }

  const existing = await getBookById(id);
  if (!existing) return sendError(res, 404, `Book ${id} not found`);

  // the merged book must pass the same validation as a complete book
  const { value, error } = validateBook({ ...existing, ...changes });
  if (error) return sendError(res, 400, error);

  const result = await replaceBook(id, value);
  if (result.notFound) return sendError(res, 404, `Book ${id} not found`);
  if (result.conflict) {
    return sendError(res, 409, "A book with this title and author already exists");
  }
  res.json(result.book);
});

app.delete("/api/books/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, "id must be a positive integer");
  const deleted = await deleteBook(id);
  if (!deleted) return sendError(res, 404, `Book ${id} not found`);
  res.status(204).end();
});

// --- Statistics: computed from the current data on every request -------

app.get("/api/stats", async (req, res) => {
  const books = await getAllBooks();
  const rated = books.filter((book) => book.rating !== null);
  const byGenre = {};
  for (const book of books) {
    byGenre[book.genre] = (byGenre[book.genre] ?? 0) + 1;
  }
  const readCount = books.filter((book) => book.read).length;
  res.json({
    total: books.length,
    read: readCount,
    unread: books.length - readCount,
    averageRating:
      rated.length === 0
        ? null
        : Math.round((rated.reduce((sum, book) => sum + book.rating, 0) / rated.length) * 100) / 100,
    byGenre,
  });
});

// Deliberately throws inside an async handler to prove the error middleware works
// (documented in the README).
app.get("/api/crash", async () => {
  await Promise.resolve();
  throw new Error("Deliberate crash for testing the error handler");
});

// --- 404 fallback for /api (registered after all routes, Express 5 safe) ---

app.use("/api", (req, res) => {
  sendError(res, 404, "Not found");
});

// --- Error-handling middleware (four parameters, registered last) ---

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return sendError(res, 400, "Malformed JSON in request body");
  }
  if (err.type === "entity.too.large") {
    return sendError(res, 413, "Request body is too large");
  }
  const known = translateDbError(err);
  if (known) return res.status(known.status).json(known.body);

  console.error(err); // full error stays on the server
  sendError(res, 500, "Something went wrong");
});

// --- Start: connect and build the indexes BEFORE listening -------------

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init()]);
} catch (error) {
  console.error(`Could not connect to MongoDB: ${error.message}`);
  console.error("Is it running? Try: docker compose up -d");
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`API running at http://localhost:${PORT} (allowed origin: ${CLIENT_ORIGIN})`);
});
