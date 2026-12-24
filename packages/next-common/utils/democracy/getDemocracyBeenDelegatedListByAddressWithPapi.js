import { isSameAddress } from "..";
import { Conviction } from "../referendumCommon";
import { calcVotes } from "./votes/passed/common";
import { createDelegatorList } from "../delegatorList";

async function scan(papi) {
  const storage = papi.query.Democracy.VotingOf;
  return papi.blockHash
    ? storage.getEntries()
    : storage.getEntries({ at: "best" });
}

function selectDelegators(votingOfEntries, address) {
  const beenDelegated = [];
  for (const entry of votingOfEntries || []) {
    const account = entry?.keyArgs?.[0];
    const voting = entry?.value;

    if (voting?.type !== "Delegating") {
      continue;
    }

    const delegating = voting?.value;
    if (!delegating || !isSameAddress(delegating.target, address)) {
      continue;
    }

    const conviction = Conviction[delegating.conviction.type];
    const votes = calcVotes(delegating.balance?.toString(), conviction);

    beenDelegated.push({
      delegator: account,
      ...delegating,
      conviction,
      votes,
    });
  }

  return beenDelegated;
}

export const democracyPapiDelegators = createDelegatorList(
  scan,
  selectDelegators,
  (papi) => !papi.blockHash,
);
export const getDemocracyBeenDelegatedListByAddressWithPapi =
  democracyPapiDelegators.get;
