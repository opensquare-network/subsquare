import useVoteActionsQuery from "next-common/hooks/useVoteActionsQuery";

export default function useQueryVoteActions(referendumIndex) {
  return useVoteActionsQuery("fellowship", referendumIndex);
}
