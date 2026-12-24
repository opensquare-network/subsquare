import { useMemo } from "react";
import { Conviction, isAye } from "../../utils/referendumCommon";
import { useContextApi } from "next-common/context/api";
import { useStorageQuery } from "../common/useSubStorage";

function findVote(casting, referendumIndex) {
  return casting?.votes?.find(([index]) => index === referendumIndex)?.[1];
}

export async function getReferendaDirectVote(
  api,
  address,
  trackId,
  referendumIndex,
) {
  const voting = await api.query.convictionVoting.votingFor(address, trackId);
  const jsonVoting = voting?.toJSON();
  if (!jsonVoting) {
    return;
  }

  const casting = jsonVoting.casting;
  if (!casting) {
    return;
  }

  const vote = findVote(casting, referendumIndex);
  const delegations = casting.delegations.votes;

  return {
    vote,
    delegations,
  };
}

function useVotingFor(api, address, trackId) {
  const { result, loading } = useStorageQuery(
    api,
    "convictionVoting",
    "votingFor",
    [address, trackId],
    { mode: "query", skip: !address },
  );
  const voting = useMemo(() => result?.toJSON(), [result]);
  return { voting, loading };
}

export default function useSubAddressReferendaVote(
  trackId,
  referendumIndex,
  address,
) {
  const api = useContextApi();
  const self = useVotingFor(api, address, trackId);
  const { casting, delegating } = self.voting ?? {};
  const target = useVotingFor(api, delegating?.target, trackId);
  const isLoading = self.loading || target.loading;

  let vote = null;
  if (casting) {
    vote = {
      ...findVote(casting, referendumIndex),
      delegations: casting.delegations,
    };
  } else if (delegating && !isLoading) {
    const standard = findVote(
      target.voting?.casting,
      referendumIndex,
    )?.standard;
    vote = {
      delegating: {
        ...delegating,
        conviction: Conviction[delegating.conviction],
        ...(standard && { voted: true, aye: isAye(standard.vote) }),
      },
    };
  }

  return {
    vote,
    isLoading,
    isLoaded: vote !== null,
  };
}
