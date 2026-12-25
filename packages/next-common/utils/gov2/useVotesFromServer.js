import { useCallback } from "react";
import { useReferendaVotes } from "next-common/context/referenda/votes";

export function useFetchVotesFromServer() {
  const { fetch, failed } = useReferendaVotes();
  return { fetch: useCallback(() => fetch(), [fetch]), failed };
}

export function useUpdateVotesFromServer() {
  const { update } = useReferendaVotes();
  return { update };
}
