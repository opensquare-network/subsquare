import { clearVotingForEntries } from "./gov2/gov2ReferendumVote";
import { democracyDelegators } from "./democracy/getDemocracyBeenDelegatedListByAddress";
import { democracyPapiDelegators } from "./democracy/getDemocracyBeenDelegatedListByAddressWithPapi";

export function onOpenGovDelegationInBlock(callback) {
  return (...args) => {
    clearVotingForEntries();
    return callback?.(...args);
  };
}

export function onDemocracyDelegationInBlock(callback) {
  return (...args) => {
    // The signer uses Polkadot.js, while the receiving views use both clients.
    democracyDelegators.clear();
    democracyPapiDelegators.clear();
    return callback?.(...args);
  };
}
