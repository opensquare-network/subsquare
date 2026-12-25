import { useCallback } from "react";
import { backendApi } from "next-common/services/nextApi";
import { gov2ReferendumsVoteCallsApi } from "next-common/services/url";
import { classifyVoteCalls } from "next-common/utils/gov2/votes/classifyVoteCalls";
import { openGovEmptyVotes as emptyVotes } from "next-common/utils/democracy/votes/passed/common";
import {
  getOrCreateStorage,
  STORAGE_ITEM_KEY,
  STORAGE_NAMES,
} from "next-common/utils/indexedDB/voteCalls";
import useAsyncQuery from "./useAsyncQuery";

const { ALLAYE, ALLNAY, ALLABSTAIN } = STORAGE_ITEM_KEY;

function storageFor(index) {
  return getOrCreateStorage(`${STORAGE_NAMES.REFERENDA_CALLS}-${index}`);
}

async function cacheCalls(index, { allAye, allNay, allAbstain }) {
  const storage = storageFor(index);
  if (!storage) return;
  await Promise.all([
    storage.setItem(ALLAYE, allAye),
    storage.setItem(ALLNAY, allNay),
    storage.setItem(ALLABSTAIN, allAbstain),
  ]);
}

export default function useVoteCalls(referendumIndex) {
  const readCache = useCallback(async () => {
    const storage = storageFor(referendumIndex);
    if (!storage) return emptyVotes;
    const [allAye, allNay, allAbstain] = await Promise.all([
      storage.getItem(ALLAYE),
      storage.getItem(ALLNAY),
      storage.getItem(ALLABSTAIN),
    ]);
    return {
      allAye: allAye ?? [],
      allNay: allNay ?? [],
      allAbstain: allAbstain ?? [],
    };
  }, [referendumIndex]);

  const readCalls = useCallback(
    async (signal) => {
      const { result } = await backendApi.fetch(
        gov2ReferendumsVoteCallsApi(referendumIndex),
        {},
        { signal },
      );
      if (signal.aborted || !Array.isArray(result)) return emptyVotes;
      const calls = classifyVoteCalls(result);
      cacheCalls(referendumIndex, calls).catch(console.error);
      return calls;
    },
    [referendumIndex],
  );

  const enabled = referendumIndex != null;
  const cached = useAsyncQuery(enabled ? readCache : null);
  const server = useAsyncQuery(enabled ? readCalls : null);
  // A slow cache read must never overwrite a completed request, even an empty one.
  return {
    result: (server ? server.value : cached?.value) ?? emptyVotes,
    isLoading: enabled && !server,
  };
}
