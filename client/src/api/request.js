// The one place that calls fetch. Components never build URLs or call fetch themselves.
const API_URL = import.meta.env.VITE_API_URL;

// Returns { data, headers }. A failed response becomes an Error with the server's
// message and, for validation errors, the list of details.
export async function request(path, { method = "GET", body, signal } = {}) {
  const options = { method, signal, headers: {} };
  // Content-Type only when there is a body
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_URL}${path}`, options);

  // 204 No Content has no body to parse
  if (response.status === 204) return { data: null, headers: response.headers };

  let data = null;
  try {
    data = await response.json();
  } catch {
    // the body was empty or not JSON
  }

  // fetch does not reject on 4xx/5xx
  if (!response.ok) {
    const error = new Error(data?.error ?? `Request failed with status ${response.status}`);
    error.details = data?.details ?? [];
    throw error;
  }
  return { data, headers: response.headers };
}

// Builds "?genre=fantasy&q=the+hobbit" safely: values are encoded, empty ones skipped
export function buildQuery(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== "" && value !== undefined && value !== null) {
      search.set(key, String(value));
    }
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}
