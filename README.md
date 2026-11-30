# Reading List - Express + MongoDB (Mongoose) + React

Assignment 10: the Reading List application with a real database. Books and authors are stored in MongoDB (run locally with Docker Compose), the API is Express 5 + Mongoose, and the client is React + Vite. The previous version (data in server memory) is tagged `assignment9-final`.

## Install and run

You need Node.js (current LTS) and Docker.

**1. Database** (repository root):

```
docker compose up -d        # MongoDB 8 on 127.0.0.1:27017, data in a named volume
docker compose logs mongo   # database logs
docker compose down         # stop (the data stays); add -v to delete the data
```

**2. Server** (port 3000):

```
cd server
npm install
cp .env.example .env     # Windows PowerShell: Copy-Item .env.example .env
npm run seed             # empties both collections and inserts sample data
npm start                # or: npm run dev
```

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | port of the API |
| `CLIENT_ORIGIN` | `http://localhost:5173` | the single origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | connection string |

The scripts load `.env` with `--env-file=.env`. The server connects and builds the indexes before it listens; if the database cannot be reached it prints `Could not connect to MongoDB: ...` and exits with code 1.

**3. Client** (port 5173):

```
cd client
npm install
cp .env.example .env
npm run dev
```

`VITE_API_URL` (default example `http://localhost:3000/api`) is the base URL of the API. `.env` files are never committed.

## File organization

```
compose.yaml            MongoDB service (mongo:8, local port only, named volume)
server/
  models/Author.js      author schema, shared toJSON transform, unique name index
  models/Book.js        book schema: validation, rating rule, tags, unique title+author index
  server.js             routes, query parsing, error translation, connect-then-listen
  seed.js               sample data (npm run seed)
  .env.example
client/
  src/api/request.js    shared fetch helper
  src/api/books.js      book requests (reads X-Total-Count)
  src/api/authors.js    author requests
  src/components/       Filters, BookList, BookItem, BookForm, AuthorPanel,
                        Pagination, StatsPanel, ErrorMessage
  src/App.jsx           state, loading, paging and actions
```

## API summary

| Route | Success | Errors |
| --- | --- | --- |
| `GET /api/authors` (sorted by name) | 200 | - |
| `GET /api/authors/:id` | 200 | 400, 404 |
| `POST /api/authors` | 201 + `Location` | 400, 409 |
| `PATCH /api/authors/:id` | 200 | 400, 404, 409 |
| `DELETE /api/authors/:id` | 204 | 400, 404, 409 (author has books) |
| `GET /api/books` | 200 + `X-Total-Count` | 400 |
| `GET /api/books/:id` | 200 | 400, 404 |
| `POST /api/books` | 201 + `Location` | 400, 409 |
| `PUT` / `PATCH /api/books/:id` | 200 | 400, 404, 409 |
| `DELETE /api/books/:id` | 204 | 400, 404 |
| `GET /api/stats` | 200 | - |

List options: `genre`, `read`, `author`, `tag`, `q` (title, escaped before building the regular expression), `sort` (`title`, `year`, `rating`, `createdAt`), `order`, `limit` (1-50, default 10), `page`. The page query and the count run together with `Promise.all`. A repeated or invalid parameter is a `400`.

**Sorting by rating:** books without a rating have `rating: null`, and MongoDB orders `null` before every number. So they appear **first** with `order=asc` and **last** with `order=desc`. I kept the database's own order instead of re-sorting in JavaScript, because re-sorting one page would be wrong across pages.

## curl evidence

Captured against a freshly seeded database (server run on another port, shown as 3000). `Date`, `ETag`, `Connection`, `Keep-Alive`, `X-Powered-By`, `Content-Length`, `Vary` and the CORS headers are removed for brevity.

```
$ curl --include http://localhost:3000/api/stats    # BEFORE
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"total":10,"read":5,"unread":5,"averageRating":4.2,"byGenre":{"fantasy":5,"fiction":2,"history":2,"science":1}}


$ curl --include 'http://localhost:3000/api/books?genre=fantasy&read=true&sort=year&order=desc'
HTTP/1.1 200 OK
X-Total-Count: 2
Content-Type: application/json; charset=utf-8

[{"title":"Mistborn","author":{"name":"Brandon Sanderson","id":"6b098c0fd4da4ab82727ea15"},"year":2006,"genre":"fantasy","read":true,"rating":3,"tags":["magic"],"createdAt":"2026-11-27T13:56:31.700Z","updatedAt":"2026-11-27T13:56:31.700Z","id":"6b098c0fd4da4ab82727ea1d"},{"title":"The Hobbit","author":{"name":"J.R.R. Tolkien","id":"6b098c0fd4da4ab82727ea12"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["classic","adventure"],"createdAt":"2026-11-27T13:56:31.700Z","updatedAt":"2026-11-27T13:56:31.700Z","id":"6b098c0fd4da4ab82727ea18"}]


$ curl --include http://localhost:3000/api/books/6b098c0fd4da4ab82727ea16
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"title":"Dune","author":{"name":"Frank Herbert","id":"6b098c0fd4da4ab82727ea11"},"year":1965,"genre":"fiction","read":true,"rating":5,"tags":["classic","space"],"createdAt":"2026-11-27T13:56:31.699Z","updatedAt":"2026-11-27T13:56:31.699Z","id":"6b098c0fd4da4ab82727ea16"}


$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"Warbreaker","author":"6b098c0fd4da4ab82727ea15","year":2009,"genre":"fantasy","tags":[" Magic "]}'
HTTP/1.1 201 Created
Location: /api/books/6b098c1420839fcf4f05163e
Content-Type: application/json; charset=utf-8

{"title":"Warbreaker","author":{"name":"Brandon Sanderson","id":"6b098c0fd4da4ab82727ea15"},"year":2009,"genre":"fantasy","read":false,"rating":null,"tags":["magic"],"createdAt":"2026-11-27T13:56:36.050Z","updatedAt":"2026-11-27T13:56:36.050Z","id":"6b098c1420839fcf4f05163e"}


$ curl --include http://localhost:3000/api/stats    # AFTER the POST
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"total":11,"read":5,"unread":6,"averageRating":4.2,"byGenre":{"fantasy":6,"fiction":2,"history":2,"science":1}}


$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"","year":3000,"genre":"poetry","tags":["a","b","c","d","e","f"]}'
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"Validation failed","details":["author is required","title is required","year cannot be in the future","genre must be one of: fiction, non-fiction, science, history, fantasy, other","a book can have at most 5 tags"]}


$ curl --include -X PATCH http://localhost:3000/api/books/6b098c0fd4da4ab82727ea19 -H 'Content-Type: application/json' -d '{"rating":4}'
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"Validation failed","details":["rating is only allowed when read is true"]}


$ curl --include http://localhost:3000/api/books/123
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"id must be a valid ObjectId"}


$ curl --include http://localhost:3000/api/books/0123456789abcdef01234567
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8

{"error":"Book not found"}


$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"Ghost Book","author":"0123456789abcdef01234567","year":2000}'
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"author must be the id of an existing author"}


$ curl --include -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"DUNE","author":"6b098c0fd4da4ab82727ea11","year":1965}'
HTTP/1.1 409 Conflict
Content-Type: application/json; charset=utf-8

{"error":"A book with this title and author already exists"}


$ curl --include -X DELETE http://localhost:3000/api/authors/6b098c0fd4da4ab82727ea11
HTTP/1.1 409 Conflict
Content-Type: application/json; charset=utf-8

{"error":"Cannot delete an author who still has books"}


$ curl --include -X DELETE http://localhost:3000/api/books/6b098c0fd4da4ab82727ea1f
HTTP/1.1 204 No Content



$ curl --include -X DELETE http://localhost:3000/api/books/6b098c0fd4da4ab82727ea1f    # repeated
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8

{"error":"Book not found"}
```

The stats changed from `total: 10` to `11` and `fantasy: 5` to `6` after the `POST`; nothing is stored separately.

## mongosh evidence

Run with `docker compose exec mongo mongosh readinglist` after `npm run seed`.

```
> db.books.findOne()
{
  _id: ObjectId('6b098c34371268438e99d0c8'),
  title: 'Dune',
  author: ObjectId('6b098c34371268438e99d0c3'),
  year: 1965,
  genre: 'fiction',
  read: true,
  rating: 5,
  tags: [ 'classic', 'space' ],
  __v: 0,
  createdAt: ISODate('2026-11-27T13:57:08.861Z'),
  updatedAt: ISODate('2026-11-27T13:57:08.861Z')
}
```

The book stores only the author's `ObjectId`, not the name (a reference). The tags are stored inside the document (embedded). The database has `_id` and `__v`; the API hides them with the `toJSON` transform.

```
> db.authors.findOne()
{
  _id: ObjectId('6b098c34371268438e99d0c3'),
  name: 'Frank Herbert',
  born: 1920,
  __v: 0,
  createdAt: ISODate('2026-11-27T13:57:08.844Z'),
  updatedAt: ISODate('2026-11-27T13:57:08.844Z')
}
```

This is the document the book's `author` id points to; `createdAt` and `updatedAt` come from `timestamps: true`.

```
> db.books.getIndexes()
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { title: 1, author: 1 },
    name: 'title_1_author_1',
    unique: true,
    collation: { locale: 'en', strength: 2, ... }
  }
]
```

`title_1_author_1` is my unique index. Its collation (`strength: 2`) makes the comparison ignore letter case (some default collation fields are shortened here).

## Reasoning questions

### 1. Persistence (experiment)

I inserted a test book (11 books) and restarted the server: the book was still there, because the data is in MongoDB, not in the Node process. After `docker compose down` and `up -d` the count was still 11, but after `docker compose down -v` and `up -d` (without seeding) it was 0. The part of `compose.yaml` that explains this is the named volume `mongo-data:/data/db`: `down` removes the container but keeps the volume, while `-v` removes the volume and the data with it.

### 2. `unique` (experiment)

Creating `dune` by the same author again gave a `MongoServerError` with code `11000` (`E11000 duplicate key error ... index: title_1_author_1`). `unique` is not a validator: it only asks Mongoose to build a unique index, and the *database* rejects the second write, so it does not appear as a `ValidationError`. My `translateDbError` function checks `error.code === 11000` and answers `409`; this also works when two requests arrive at the same time, which a "search first, then insert" check would not.

### 3. Update validators (experiment)

`findByIdAndUpdate(id, { year: 3000 })` with no options saved the future year without any complaint. With `{ runValidators: true }` it failed with `ValidationError: year: year cannot be in the future`. But when I then sent `{ read: false }` with `runValidators: true` for a rated book, it was **accepted** and left `read: false, rating: 5`: update validators only check the paths in the update, not the whole document. With find -> change -> `save()` the document is validated as a whole, so the `rating` rule works (my `pre("validate")` hook re-checks `rating` when `read` changes).

### 4. Not found vs invalid

A malformed id like `123` cannot be an ObjectId at all: `Book.findById("123")` throws a `CastError`. A well-formed id that matches nothing, like `0123456789abcdef01234567`, is a valid query that simply returns `null`. My API answers `400` for the first (checked with `isObjectIdOrHexString` before querying) and `404` for the second.

### 5. Embedding vs referencing

Tags are small strings that belong to one book, are always read together with it and have no life of their own, so they are embedded. An author is shared by many books and has its own fields and routes, so it is referenced: renaming an author changes one document. If I wanted to manage tags themselves (rename a tag everywhere, give it a description or colour, list all tags with counts), I would move them to their own collection and reference them.

### 6. Integrity and `populate` (experiment)

I removed the check and deleted an author who had a book. Requesting that book then showed `"author": null`: the book still holds the old id, but `populate` finds no document for it, and MongoDB did nothing to stop it. With `mongoose.set("debug", true)`, listing ten books sent **two** queries: `books.find(...)` and then one `authors.find({ _id: { $in: [...] } })` with the distinct author ids; Mongoose then puts each author into its book.

### 7. Secrets and configuration

The connection string is in `server/.env` (not committed, listed in `.gitignore`) and as a placeholder/local default in `server/.env.example`, `server.js` and `seed.js` (committed; it has no password). A classmate, or someone using a hosted database, only changes `MONGODB_URI` in their own `.env`; no code has to be edited.

## Self-study notes

- **Case-insensitive uniqueness:** I used a unique index with a collation (`{ locale: "en", strength: 2 }`) instead of an extra normalised field. I tested it by creating `DUNE` for the same author, which gave `409`. The same collation is used for the author name index and for sorting by title or name.
- **Aggregation for statistics:** `/api/stats` uses `Book.aggregate` with `$facet`: one `$group` for total, read and `$avg` of rating (which ignores `null` and gives `null` when nothing is rated) and one `$group` by genre. The database does the counting, so the server does not load every book.
- **`isValidObjectId` vs `isObjectIdOrHexString`:** `isObjectIdOrHexString` is true only for an ObjectId or a 24-character hex string. The documentation describes `isValidObjectId` as "can Mongoose cast this", which is a looser question. For the values I tried (`"123"`, a 12-character string, the number `123`, a 24-hex string) both gave the same answers in my version, but I use `isObjectIdOrHexString` because it states exactly what I want.
- **Mongoose debug:** `mongoose.set("debug", true)` prints every query; it showed that `populate` is a second query with `$in`, not a join.
- **`lean()`:** it returns plain objects instead of Mongoose documents, so the `toJSON` transform does not run: my test showed `_id` and `__v` in the result and no `id`. That is why I do not use `lean()` for responses.
- **MongoDB logs:** `docker compose logs mongo` shows the server's JSON log lines, for example `"msg":"Waiting for connections"` when it is ready.
- **CORS and `X-Total-Count`:** a browser only lets the page read custom response headers that the server lists in `Access-Control-Expose-Headers`, so I added `exposedHeaders: ["X-Total-Count", "Location"]` to `cors`.

## Challenges

- Making the `rating` rule hold for `PATCH` requests that only send `read`: `save()` validates only changed paths, so I had to mark `rating` for validation when `read` changes.
- `PUT` must reset omitted optional fields, so I set every field explicitly with its default.
- Keeping paging correct in the client: a changed filter returns to page 1, and an emptied page goes back one page.
- Checking referential integrity myself, because MongoDB does not do it.
