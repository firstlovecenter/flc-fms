/**
 * A same-site path from a `?from=` value, or null. "//host" and "/\host" are
 * read by browsers as another site, which would make this an open redirect.
 */
export function safeRedirectPath(from: string | null | undefined): string | null {
  return from && /^\/(?![/\\])/.test(from) ? from : null;
}
