import { Deferred } from "next-common/utils/deferred";
import QuickLRU from "quick-lru";

const batchSize = 1000;
const cachedAvatars = new QuickLRU({ maxSize: 1000 });
const queries = new Map();
const pending = new Map();
const listeners = new Map();

async function loadBatch(batch) {
  let avatars;
  try {
    const res = await fetch(
      new URL("avatars", process.env.NEXT_PUBLIC_BACKEND_API_END_POINT),
      {
        headers: {
          accept: "application/json, text/plain, */*",
          "content-type": "application/json;charset=UTF-8",
        },
        method: "POST",
        body: JSON.stringify({ addresses: [...batch.keys()] }),
      },
    );
    if (!res.ok) throw new Error(`Avatar request failed (${res.status})`);
    const data = await res.json();
    if (
      !Array.isArray(data) ||
      data.some(
        (item) =>
          typeof item?.address !== "string" ||
          typeof item.avatarCid !== "string",
      )
    ) {
      throw new Error("Invalid avatar response");
    }
    avatars = new Map(data.map((item) => [item.address, item.avatarCid]));
  } catch (error) {
    for (const [address, query] of batch) {
      if (queries.get(address) !== query) continue;
      queries.delete(address);
      query.reject(error);
    }
    return;
  }

  for (const [address, query] of batch) {
    // Publishing or unsetting an avatar can supersede one entry in this batch.
    if (queries.get(address) !== query) continue;
    queries.delete(address);
    const avatar = avatars.get(address) || null;
    cachedAvatars.set(address, avatar);
    query.resolve(avatar);
    listeners.get(address)?.forEach((notify) => notify());
  }
}

function flush() {
  const entries = [...pending];
  pending.clear();
  for (let i = 0; i < entries.length; i += batchSize) {
    loadBatch(new Map(entries.slice(i, i + batchSize)));
  }
}

export function fetchAvatar(address) {
  if (!address) return Promise.resolve(null);
  if (cachedAvatars.has(address))
    return Promise.resolve(cachedAvatars.get(address));
  if (queries.has(address)) return queries.get(address).promise;

  const query = new Deferred();
  queries.set(address, query);
  pending.set(address, query);
  if (pending.size === 1) setTimeout(flush, 500);
  return query.promise;
}

export function getCachedAvatar(address) {
  return cachedAvatars.get(address) || null;
}

export function subscribeAvatar(address, notify) {
  if (!address) return () => {};
  if (!listeners.has(address)) listeners.set(address, new Set());
  const subscribers = listeners.get(address);
  subscribers.add(notify);
  fetchAvatar(address).catch(() => {
    // Leave failures uncached so the next subscriber can retry.
  });
  return () => {
    subscribers.delete(notify);
    if (!subscribers.size) listeners.delete(address);
  };
}

export async function refreshAvatar(address) {
  if (!address) return;
  if (cachedAvatars.delete(address)) {
    listeners.get(address)?.forEach((notify) => notify());
  }
  // Unsent reads will already see the update. Redirect older in-flight callers
  // to the fresh result without discarding other addresses in their batch.
  const previous = pending.has(address) ? null : queries.get(address);
  if (previous) queries.delete(address);
  const next = fetchAvatar(address);
  previous?.resolve(next);
  // Publishing and unsetting call this in the background.
  await next.catch(() => null);
}

export const getAvatar = getCachedAvatar;
