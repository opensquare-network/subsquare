import QuickLRU from "quick-lru";
import { queryIdentityMapWithFailures } from "./identityBatch";

const cachedIdentities = new QuickLRU({ maxSize: 1000 });
const inFlightQueries = new Map();
const identityVersions = new Map();
let queuedQueriesByChain = new Map();
let flushScheduled = false;

function getIdentityKey(chain, address) {
  return `${chain}/${address}`;
}

function getVersion(key) {
  return identityVersions.get(key) || 0;
}

function createQueuedQuery(chain, address) {
  const key = getIdentityKey(chain, address);
  const version = getVersion(key);
  let resolve;
  const promise = new Promise((promiseResolve) => {
    resolve = promiseResolve;
  });
  const query = { address, key, promise, resolve, version };

  inFlightQueries.set(key, query);
  const chainQueue = queuedQueriesByChain.get(chain) || [];
  chainQueue.push(query);
  queuedQueriesByChain.set(chain, chainQueue);

  return query;
}

function finishQuery(query, identity, cacheResult) {
  if (cacheResult && getVersion(query.key) === query.version) {
    cachedIdentities.set(query.key, identity);
  }

  if (inFlightQueries.get(query.key) === query) {
    inFlightQueries.delete(query.key);
  }
  query.resolve(identity);
}

async function flushChainQueries(chain, queries) {
  const addresses = [...new Set(queries.map(({ address }) => address))];
  let result;
  try {
    result = await queryIdentityMapWithFailures(chain, addresses);
  } catch (error) {
    console.error(`Failed to fetch identities for ${chain}:`, error);
    for (const query of queries) {
      finishQuery(query, null, false);
    }
    return;
  }

  const { identities, failedAddresses, errors } = result;

  if (errors.length > 0) {
    console.error(`Failed to fetch identities for ${chain}:`, errors[0]);
  }

  for (const query of queries) {
    finishQuery(
      query,
      identities.get(query.address) || null,
      !failedAddresses.has(query.address),
    );
  }
}

async function flushQueuedQueries() {
  const queues = queuedQueriesByChain;
  queuedQueriesByChain = new Map();
  flushScheduled = false;

  await Promise.all(
    [...queues].map(([chain, queries]) => flushChainQueries(chain, queries)),
  );
}

function scheduleFlush() {
  if (flushScheduled) {
    return;
  }

  flushScheduled = true;
  queueMicrotask(flushQueuedQueries);
}

function loadIdentity(chain, address) {
  const key = getIdentityKey(chain, address);
  if (cachedIdentities.has(key)) {
    return Promise.resolve(cachedIdentities.get(key));
  }

  const inFlightQuery = inFlightQueries.get(key);
  if (inFlightQuery) {
    return inFlightQuery.promise;
  }

  const query = createQueuedQuery(chain, address);
  scheduleFlush();
  return query.promise;
}

export function fetchIdentity(chain, address) {
  if (!chain || !address) {
    return Promise.resolve(null);
  }

  return loadIdentity(chain, address);
}

export async function fetchIdentities(chain, addresses = []) {
  const uniqueAddresses = [...new Set(addresses.filter(Boolean))];
  const identities = new Map();

  if (!chain) {
    for (const address of uniqueAddresses) {
      identities.set(address, null);
    }
    return identities;
  }

  const loadedIdentities = await Promise.all(
    uniqueAddresses.map((address) => loadIdentity(chain, address)),
  );
  uniqueAddresses.forEach((address, index) => {
    identities.set(address, loadedIdentities[index]);
  });

  return identities;
}

/**
 * @description sync, get identity from cache
 */
export function getCachedIdentity(chain, address) {
  if (!chain || !address) {
    return null;
  }

  return cachedIdentities.get(getIdentityKey(chain, address)) || null;
}

export const getIdentity = getCachedIdentity;

export function clearCachedIdentities(list, clearPending = false) {
  list.forEach(({ chain, address }) => {
    if (!chain || !address) {
      return;
    }

    const key = getIdentityKey(chain, address);
    cachedIdentities.delete(key);

    if (clearPending) {
      identityVersions.set(key, getVersion(key) + 1);
      inFlightQueries.delete(key);
    }
  });
}
