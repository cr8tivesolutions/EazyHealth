let sessionToken: string | null = null;

export function getSessionToken() {
  return sessionToken;
}

export function readStoredToken(): string | null {
  try {
    localStorage.removeItem("eazyhealth_user");
    return localStorage.getItem("eazyhealth_token");
  } catch {
    return null;
  }
}

export function setSessionToken(value: string | null) {
  sessionToken = value;
  try {
    localStorage.removeItem("eazyhealth_user");
    if (value) localStorage.setItem("eazyhealth_token", value);
    else localStorage.removeItem("eazyhealth_token");
  } catch {
    // This tab can still sign in when persistent browser storage is unavailable.
  }
}
