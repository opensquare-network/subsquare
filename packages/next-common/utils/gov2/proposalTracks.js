// During a rolling deployment older records may not have isActive yet.
// The connected runtime also rules out stale IDs in an older page response.
export function getProposalTracks(tracks, runtimeTracks) {
  if (!tracks?.length) {
    return tracks;
  }

  const runtimeIds =
    runtimeTracks &&
    new Set(runtimeTracks.map((entry) => Number(entry.id ?? entry[0])));
  return tracks.filter(
    ({ id, isActive }) =>
      isActive !== false && (!runtimeIds || runtimeIds.has(id)),
  );
}

export function getProposalOrigin(track) {
  if (!track || track.isActive === false) {
    return;
  }

  const { origins } = track;
  const origin = Array.isArray(origins) ? origins[0] : origins;
  if (
    origin &&
    typeof origin === "object" &&
    !Array.isArray(origin) &&
    Object.keys(origin).length === 1 &&
    Object.values(origin)[0]
  ) {
    return origin;
  }
}
