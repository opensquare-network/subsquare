import { useCallback, useMemo, useReducer, useSyncExternalStore } from "react";
import { useContextApi } from "next-common/context/api";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { referendumState } from "next-common/utils/consts/referendum";
import normalizeDemocracyVote from "next-common/components/myvotes/democracy/normalize";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import {
  createSubscriptionStore,
  emptyStore,
  waitingStore,
} from "next-common/hooks/common/subscriptionStore";

function useAccountVoting(api, address) {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const store = useMemo(() => {
    if (!api || !address) return emptyStore;
    return createSubscriptionStore(
      api,
      `democracy:list:${address}:${attempt}`,
      async (publish) => {
        // A rejected attempt can still call its listener before the user retries.
        let active = true;
        try {
          return await api.query.democracy.votingOf(address, (voting) => {
            if (active) publish(voting);
          });
        } catch (error) {
          active = false;
          throw error;
        }
      },
    );
  }, [api, address, attempt]);

  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  return { snapshot, retry };
}

function useTargetVoting(api, snapshot) {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const load = useCallback(
    () =>
      api.query.democracy.votingOf(
        snapshot.result.asDelegating.target.toString(),
      ),
    // Retry only the target read for this account notification.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api, snapshot, attempt],
  );
  const query = useAsyncQuery(snapshot.result?.isDelegating ? load : null);
  return { target: query?.value, failed: query?.failed, retry };
}

function getMarks(visible, direct, delegating) {
  const marks = new Map();
  if (!direct) return marks;
  for (const [index, raw] of direct.votes) {
    const id = index.toNumber();
    if (!visible.has(id) || !(raw.isStandard || raw.isSplit)) continue;
    const vote = normalizeDemocracyVote(raw);
    if (delegating && !vote.isSplit) {
      vote.balance = delegating.balance.toString();
      vote.conviction = delegating.conviction.toNumber();
    }
    marks.set(id, {
      vote,
      isDelegating: !!delegating,
      delegations: delegating
        ? null
        : { votes: direct.delegations.votes.toString() },
    });
  }
  return marks;
}

export default function useVoteMarks(items) {
  const api = useContextApi();
  const address = useRealAddress();
  const visible = new Set(
    items
      .filter(
        (item) =>
          item.status === referendumState.Started &&
          item.referendumIndex != null,
      )
      .map((item) => item.referendumIndex),
  );
  const { snapshot, retry } = useAccountVoting(
    api,
    visible.size ? address : null,
  );
  const lookup = useTargetVoting(api, snapshot);
  if (snapshot.error) return { status: "subscriptionFailed", retry };
  if (lookup.failed) return { status: "targetFailed", retry: lookup.retry };

  const voting = snapshot.result;
  const delegating = voting?.isDelegating ? voting.asDelegating : null;
  const source = delegating ? lookup.target : voting;
  return {
    marks: getMarks(
      visible,
      source?.isDirect ? source.asDirect : null,
      delegating,
    ),
  };
}
