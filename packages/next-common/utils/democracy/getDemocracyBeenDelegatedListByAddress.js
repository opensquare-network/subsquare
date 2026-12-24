import { isSameAddress } from "..";
import { Conviction } from "../referendumCommon";
import { calcVotes, normalizeVotingOfEntry } from "./votes/passed/common";
import { atBestBlock, createDelegatorList } from "../delegatorList";

async function scan(api) {
  const block = await atBestBlock(api);
  return block.query.democracy?.votingOf?.entries();
}

function selectDelegators(votingOfEntries, address) {
  const beenDelegated = [];
  for (const entry of votingOfEntries || []) {
    const { account, voting } = normalizeVotingOfEntry(entry);
    if (!voting.isDelegating) {
      continue;
    }

    const delegating = voting.asDelegating.toJSON();
    if (isSameAddress(delegating.target, address)) {
      const conviction = Conviction[delegating.conviction];
      const votes = calcVotes(delegating.balance, conviction);

      beenDelegated.push({
        delegator: account,
        ...delegating,
        conviction,
        votes,
      });
    }
  }

  return beenDelegated;
}

export const democracyDelegators = createDelegatorList(scan, selectDelegators);
export const getDemocracyBeenDelegatedListByAddress = democracyDelegators.get;
