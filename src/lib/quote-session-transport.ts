// In-memory only: never persist a session token or send it to another origin.
export const QUOTE_SESSION_HEADER = "x-actes-quote-access-session";
let userSessionToken = "";

export function setQuoteSessionToken(token: string) {
  userSessionToken = token;
}

export function getQuoteSessionToken() {
  return userSessionToken;
}

export async function fetchWithQuoteSession(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
  if (url.origin !== window.location.origin) return fetch(input, init);
  const headers = new Headers(input instanceof Request ? input.headers : undefined);
  new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
  if (userSessionToken) headers.set(QUOTE_SESSION_HEADER, userSessionToken);
  const response = await fetch(input, { ...init, headers });
  const refreshed = response.headers.get(QUOTE_SESSION_HEADER);
  if (refreshed !== null) setQuoteSessionToken(refreshed);
  return response;
}