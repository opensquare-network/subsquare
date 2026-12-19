import useVoteActionsQuery from "next-common/hooks/useVoteActionsQuery";

export default function useQueryVoteActions(referendumIndex) {
  return useVoteActionsQuery("gov2", referendumIndex);
}
