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

I added a test book, so there were 11 books, and restarted the server. The book was still there because the data is stored in MongoDB, not in the memory of the Node process. After `docker compose down` and `up -d` there were still 11 books. After `docker compose down -v` and `up -d` (without seeding) there were 0. The reason is the named volume `mongo-data:/data/db` in `compose.yaml`: `down` removes only the container, but `down -v` also removes the volume with the data.

### 2. `unique` (experiment)

I created `dune` again with the same author and got a `MongoServerError` with code `11000` (`E11000 duplicate key error ... index: title_1_author_1`). `unique` is not a validator. It only tells Mongoose to build a unique index, and the database itself rejects the second document, so there is no `ValidationError`. `translateDbError` checks for code `11000` and answers `409`. This also works when two requests arrive at the same time, which "search first, then insert" cannot guarantee.

### 3. Update validators (experiment)

`findByIdAndUpdate(id, { year: 3000 })` without options saved the future year. With `{ runValidators: true }` it failed with `ValidationError: year: year cannot be in the future`. But `{ read: false }` on a rated book was still accepted with `runValidators: true`, and the book ended up with `read: false, rating: 5`. Update validators only check the fields in the update. With find, change and `save()` the document is validated, and my `pre("validate")` hook checks `rating` again when `read` changes.

### 4. Not found vs invalid

`123` is not a possible ObjectId, so `Book.findById("123")` throws a `CastError`. `0123456789abcdef01234567` has the correct form but matches no document, so the query returns `null`. The API answers `400` in the first case (checked with `isObjectIdOrHexString` before the query) and `404` in the second.

### 5. Embedding vs referencing

Tags are short strings that belong to one book and are always read with it, so they are embedded in the book. An author is shared by many books and has its own fields and routes, so books only reference it. This way renaming an author changes one document. If tags needed to be managed on their own (rename a tag everywhere, add a description, count books per tag in a tag list), I would move them to their own collection.

### 6. Integrity and `populate` (experiment)

I removed the check and deleted an author who had a book. The book then showed `"author": null`: it still stored the old id, but `populate` found no document for it. MongoDB did not prevent the deletion. With `mongoose.set("debug", true)`, listing ten books sent two queries for the list: `books.find(...)` and then one `authors.find({ _id: { $in: [...] } })` with the author ids. Mongoose then puts each author into its book.

### 7. Secrets and configuration

My own connection string is in `server/.env`, which is listed in `.gitignore` and not committed. A local default without a password also appears in `server/.env.example`, `server.js` and `seed.js`, which are committed. Someone with a different or hosted database only changes `MONGODB_URI` in their own `.env`; the code stays the same.

## Self-study notes

- **Case-insensitive uniqueness:** a unique index with the collation `{ locale: "en", strength: 2 }`, so no extra lowercase field is needed. Creating `DUNE` for the same author gave `409`. Author names use the same collation, and it is also used for sorting by title or name.
- **Aggregation:** `/api/stats` uses `Book.aggregate` with `$facet`. One `$group` counts all and read books and takes the `$avg` of the rating (`null` ratings are ignored). Another `$group` counts books per genre. The server does not have to load every book.
- **`isValidObjectId` vs `isObjectIdOrHexString`:** the second is true only for an ObjectId or a 24-character hex string. The first asks whether Mongoose could cast the value, which is less strict. For the values I tried both gave the same answers, but the second says exactly what I want to check.
- **Mongoose debug:** `mongoose.set("debug", true)` prints the queries. It showed that `populate` is a separate query with `$in`, not a join.
- **`lean()`:** returns plain objects, so the `toJSON` transform does not run and the result has `_id` and `__v` instead of `id`. For this reason I do not use it for responses.
- **MongoDB logs:** `docker compose logs mongo` shows JSON log lines, for example `"msg":"Waiting for connections"` when the database is ready.
- **CORS and `X-Total-Count`:** the browser lets the page read a custom header only if it is listed in `Access-Control-Expose-Headers`, so `cors` has `exposedHeaders: ["X-Total-Count", "Location"]`.

## Challenges

- The `rating` rule for a `PATCH` that only sends `read`: `save()` validates only changed fields, so `rating` has to be marked when `read` changes.
- `PUT` must reset omitted optional fields, so every field is set explicitly with its default.
- Paging in the client: a changed filter goes back to page 1, and an emptied page goes one page back.
- MongoDB does not check references, so the API has to check them.
