import { isEmpty } from "lodash-es";
import QuickLRU from "quick-lru";
import { backendApi } from "next-common/services/nextApi";
import getChainSettings from "next-common/utils/consts/settings";

const cachedBountyIdentities = new QuickLRU({ maxSize: 1000 });
const pendingBountyQueries = new Map();
const bountyIdentityVersions = new Map();

function getBountyIdentityKey(chain, address) {
  return `bounty/${chain}/${address}`;
}

function getVersion(key) {
  return bountyIdentityVersions.get(key) || 0;
}

async function queryBountyIdentityInfo(address) {
  const { result: bountyInfo, error } = await backendApi.fetch(
    `treasury/addresses/${address}`,
    {},
    { timeout: 15 * 1000 },
  );

  if (error) {
    throw new Error(error.message || "Failed to fetch bounty identity");
  }

  if (isEmpty(bountyInfo)) {
    return null;
  }

  let identityInfo = null;
  if (bountyInfo?.type === "bounty") {
    identityInfo = {
      display: `Bounty-${bountyInfo.bountyIndex}`,
      tooltip: `Address of bounty #${bountyInfo.bountyIndex}`,
    };
  }

  if (bountyInfo?.type === "childBounty") {
    identityInfo = {
      display: `Child Bounty-${bountyInfo.parentBountyId}-${bountyInfo.index}`,
      tooltip: `Address of child bounty #${bountyInfo.index} under parent bounty #${bountyInfo.parentBountyId}`,
    };
  }

  if (!identityInfo) {
    return null;
  }

  return {
    info: { ...identityInfo, isBountyIdentity: true },
  };
}

/**
 * @description sync, get bounty identity from cache
 */
export function getCachedBountyIdentity(chain, address) {
  if (!chain || !address) {
    return null;
  }

  return (
    cachedBountyIdentities.get(getBountyIdentityKey(chain, address)) || null
  );
}

export function clearCachedBountyIdentities(list, clearPending = false) {
  list.forEach(({ chain, address }) => {
    if (!chain || !address) {
      return;
    }

    const key = getBountyIdentityKey(chain, address);
    cachedBountyIdentities.delete(key);

    if (clearPending) {
      bountyIdentityVersions.set(key, getVersion(key) + 1);
      pendingBountyQueries.delete(key);
    }
  });
}

export async function fetchBountyIdentity(chain, address) {
  if (!chain || !address) {
    return null;
  }

  const { bountyIdentity } = getChainSettings(chain);
  if (!bountyIdentity) {
    return null;
  }

  const key = getBountyIdentityKey(chain, address);
  if (cachedBountyIdentities.has(key)) {
    return cachedBountyIdentities.get(key);
  }

  if (pendingBountyQueries.has(key)) {
    return pendingBountyQueries.get(key);
  }

  const version = getVersion(key);
  const requestPromise = queryBountyIdentityInfo(address)
    .then((identity) => {
      if (getVersion(key) === version) {
        cachedBountyIdentities.set(key, identity);
      }
      return identity;
    })
    .catch((error) => {
      console.error("Failed to fetch bounty identity info:", error);
      return null;
    })
    .finally(() => {
      if (pendingBountyQueries.get(key) === requestPromise) {
        pendingBountyQueries.delete(key);
      }
    });

  pendingBountyQueries.set(key, requestPromise);
  return requestPromise;
}
