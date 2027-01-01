// Collectives encodes even unit variants as e.g. { any: null }.
// Indexed proxies can contain the codec's serialized JSON instead.
export function normalizeProxyType(value) {
  let type = value?.toJSON?.() ?? value;
  if (typeof type === "string" && type.startsWith("{")) {
    try {
      type = JSON.parse(type);
    } catch {
      return value;
    }
  }

  if (!type || typeof type !== "object") return type;

  const [key] = Object.keys(type);
  if (!key) return;
  const name = key[0].toUpperCase() + key.slice(1);
  const arg = type[key];

  if (name === "Track") {
    return Number.isInteger(arg) && arg >= 0 ? { Track: arg } : undefined;
  }

  return arg == null ? name : type;
}

export function proxyTypeLabel(value) {
  const type = normalizeProxyType(value);
  if (type?.Track != null) return `Track #${type.Track}`;
  return typeof type === "object" ? JSON.stringify(type) : type;
}
