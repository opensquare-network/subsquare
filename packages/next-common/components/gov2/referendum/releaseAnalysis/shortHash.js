export function shortHash(hash = "") {
  if (!hash || hash.length <= 20) {
    return hash;
  }

  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}
