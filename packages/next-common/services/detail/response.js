// Only a missing record may trigger a chain lookup. Never serialize the
// backend's error body, or mistake an invalid post for an indexed record.
export function readDetailResponse(response) {
  const { result, error } = response ?? {};
  if (error?.status === 404 || (!error && result == null)) {
    return { detail: null };
  }
  if (error || typeof result?._id !== "string" || !result._id.trim()) {
    return { detail: null, detailUnavailable: true };
  }
  return { detail: result };
}
