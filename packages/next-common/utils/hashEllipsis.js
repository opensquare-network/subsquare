export default function hashEllipsis(hash = "") {
  if (!hash) {
    return hash;
  }

  return hash.slice(0, 6);
}
