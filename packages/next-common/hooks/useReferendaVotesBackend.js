import { useCallback } from "react";
import { backendApi } from "next-common/services/nextApi";

export default function useReferendaVotesBackend(referendumIndex) {
  const fetchVotes = useCallback(async () => {
    try {
      const { result: rawVotes, error } = await backendApi.fetch(
        `gov2/referenda/${referendumIndex}/votes`,
      );
      if (error || !Array.isArray(rawVotes)) {
        throw new Error(error?.message || "Missing referendum votes");
      }

      return rawVotes;
    } catch (err) {
      console.error(
        "Error fetching votes for referendum:",
        referendumIndex,
        err,
      );
      throw new Error("Error fetching votes for referendum");
    }
  }, [referendumIndex]);

  return {
    fetchVotes,
  };
}
