import { request, buildQuery } from "./request.js";

// The body is the page of books; the total number of matches comes in a header
export async function listBooks(params, signal) {
  const { data, headers } = await request(`/books${buildQuery(params)}`, { signal });
  return { books: data, total: Number(headers.get("X-Total-Count")) };
}

export async function getStats(signal) {
  const { data } = await request("/stats", { signal });
  return data;
}

export async function createBook(book) {
  const { data } = await request("/books", { method: "POST", body: book });
  return data;
}

export async function replaceBook(id, book) {
  const { data } = await request(`/books/${id}`, { method: "PUT", body: book });
  return data;
}

export async function patchBook(id, changes) {
  const { data } = await request(`/books/${id}`, { method: "PATCH", body: changes });
  return data;
}

export async function deleteBook(id) {
  await request(`/books/${id}`, { method: "DELETE" });
}
