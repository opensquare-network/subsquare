import {
  clearCachedIdentities as clearRegularIdentities,
  fetchIdentities,
  fetchIdentity,
  getCachedIdentity,
  getIdentity,
} from "./identityLoader";
import {
  clearCachedBountyIdentities,
  fetchBountyIdentity,
  getCachedBountyIdentity,
} from "./bountyIdentity";

export {
  fetchBountyIdentity,
  fetchIdentities,
  fetchIdentity,
  getCachedBountyIdentity,
  getCachedIdentity,
  getIdentity,
};

export function clearCachedIdentities(list, clearPending = false) {
  clearRegularIdentities(list, clearPending);
  clearCachedBountyIdentities(list, clearPending);
}

// Keep the misspelled export for compatibility with external consumers.
export const clearCachedIdentitys = clearCachedIdentities;
