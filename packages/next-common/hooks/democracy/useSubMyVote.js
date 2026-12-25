import { useCallback, useMemo, useReducer } from "react";
import useAsyncQuery from "../useAsyncQuery";
import useAccountVoting from "./useAccountVoting";
import { Conviction, isAye } from "../../utils/referendumCommon";
import { useContextApi } from "next-common/context/api";

async function queryVotingByDelegation(api, referendumIndex, delegating = {}) {
  const { target, conviction } = delegating;
  const proxyVoting = await api.query.democracy?.votingOf(target);
  const jsonProxyVoting = proxyVoting?.toJSON();
  if (!jsonProxyVoting?.direct && !jsonProxyVoting?.delegating) {
    throw new Error("Missing delegated voting data");
  }

  const vote = (jsonProxyVoting?.direct?.votes || []).find(
    (vote) => vote[0] === referendumIndex,
  )?.[1];

  const common = {
    ...delegating,
    conviction: Conviction[conviction],
  };
  if (!vote?.standard) {
    return { delegating: common };
  }

  const aye = isAye(vote.standard.vote);
  return {
    delegating: {
      ...common,
      voted: true,
      aye,
    },
  };
}

export async function getDemocracyDirectVote(api, address, referendumIndex) {
  const voting = await api.query.democracy.votingOf(address);
  const jsonVoting = voting?.toJSON();
  if (!jsonVoting) {
    return;
  }

  const direct = jsonVoting.direct;

  if (!direct) {
    return;
  }
  const vote = (direct.votes || []).find(
    (vote) => vote[0] === referendumIndex,
  )?.[1];

  const delegations = direct.delegations.votes;

  return {
    vote,
    delegations,
  };
}

export default function useSubMyDemocracyVote(address, referendumIndex) {
  const api = useContextApi();
  const enabled = api && address && referendumIndex != null;
  const { snapshot, retry } = useAccountVoting(api, enabled ? address : null);
  const voting = useMemo(() => {
    try {
      return snapshot.result?.toJSON();
    } catch {
      return null;
    }
  }, [snapshot]);
  const [attempt, retryTarget] = useReducer((n) => n + 1, 0);
  const load = useCallback(
    () => queryVotingByDelegation(api, referendumIndex, voting.delegating),
    // Changing the attempt retries the target without replacing votingOf.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api, referendumIndex, voting, attempt],
  );
  const target = useAsyncQuery(voting?.delegating ? load : null);
  if (!enabled || snapshot.loading) return { isLoaded: false };
  if (snapshot.error || (!voting?.direct && !voting?.delegating)) {
    return { isLoaded: false, status: "subscriptionFailed", retry };
  }
  if (target?.failed)
    return { isLoaded: false, status: "targetFailed", retry: retryTarget };
  if (voting?.direct) {
    const { votes, delegations } = voting.direct;
    const vote = votes?.find(([index]) => index === referendumIndex)?.[1];
    return { isLoaded: true, vote: { ...vote, delegations } };
  }
  return { isLoaded: !!target?.value, vote: target?.value };
}
