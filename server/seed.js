// npm run seed: empties both collections and inserts sample data. Safe to run repeatedly.
import mongoose from "mongoose";
import { Author } from "./models/Author.js";
import { Book } from "./models/Book.js";

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

const authors = [
  { name: "Frank Herbert", born: 1920 },
  { name: "J.R.R. Tolkien", born: 1892 },
  { name: "Stephen Hawking", born: 1942 },
  { name: "Yuval Noah Harari", born: 1976 },
  { name: "Brandon Sanderson", born: 1975 },
];

// "by" is the author's name; it is replaced by the author's id before inserting
const books = [
  { title: "Dune", by: "Frank Herbert", year: 1965, genre: "fiction", read: true, rating: 5, tags: ["classic", "space"] },
  { title: "Dune Messiah", by: "Frank Herbert", year: 1969, genre: "fiction", tags: ["space"] },
  { title: "The Hobbit", by: "J.R.R. Tolkien", year: 1937, genre: "fantasy", read: true, rating: 5, tags: ["classic", "adventure"] },
  { title: "The Silmarillion", by: "J.R.R. Tolkien", year: 1977, genre: "fantasy" },
  { title: "A Brief History of Time", by: "Stephen Hawking", year: 1988, genre: "science", read: true, rating: 4, tags: ["physics"] },
  { title: "Sapiens", by: "Yuval Noah Harari", year: 2011, genre: "history", read: true, rating: 4 },
  { title: "Homo Deus", by: "Yuval Noah Harari", year: 2015, genre: "history" },
  { title: "Mistborn", by: "Brandon Sanderson", year: 2006, genre: "fantasy", read: true, rating: 3, tags: ["magic"] },
  { title: "The Way of Kings", by: "Brandon Sanderson", year: 2010, genre: "fantasy", tags: ["magic", "epic"] },
  { title: "Elantris", by: "Brandon Sanderson", year: 2005, genre: "fantasy" },
];

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init()]);
  await Promise.all([Book.deleteMany({}), Author.deleteMany({})]);

  const createdAuthors = await Author.insertMany(authors);
  const idByName = new Map(createdAuthors.map((author) => [author.name, author._id]));
  const createdBooks = await Book.insertMany(
    books.map(({ by, ...book }) => ({ ...book, author: idByName.get(by) })),
  );
  console.log(`Seeded ${createdAuthors.length} authors and ${createdBooks.length} books`);
} catch (error) {
  console.error(`Seeding failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
