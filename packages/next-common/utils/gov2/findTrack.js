export default function findTrack(tracks, id) {
  if (id == null) {
    return;
  }
  return tracks?.find((track) => track.id === id);
}
