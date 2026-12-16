const STORAGE_KEY = "raven-settings-return-path";

/**
 * Remembers the page settings is opened from, so that "back to app" leaves settings no matter how many settings
 * pages were visited in between. Kept in sessionStorage to survive a reload and to stay separate per tab.
 *
 * `path` has no locale prefix, as it is passed to the locale-aware router.
 */
export function saveReturnPath(path: string) {
  sessionStorage.setItem(STORAGE_KEY, path);
}

/** Falls back to the home page when settings was opened directly by its URL. */
export function getReturnPath(): string {
  return sessionStorage.getItem(STORAGE_KEY) ?? "/";
}
