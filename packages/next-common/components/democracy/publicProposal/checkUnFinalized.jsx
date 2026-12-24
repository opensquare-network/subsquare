import React, { useCallback } from "react";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { getPublicProposalStorageIndex } from "next-common/utils/democracy/proposal/id";

export default function CheckUnFinalized({ id }) {
  const apiPath = usePostApiPath();
  const proposalIndex = getPublicProposalStorageIndex(id);
  const getPublicProposal = useCallback(
    async (api, checkPallet, signal) => {
      if (proposalIndex == null || !checkPallet("Democracy", "PublicProps")) {
        return;
      }

      const proposals = await api.query.Democracy.PublicProps.getValue({
        at: "best",
        signal,
      });
      if (!proposals) {
        return;
      }
      return proposals.find(([index]) => Number(index) === proposalIndex);
    },
    [proposalIndex],
  );

  return (
    <CheckUnFinalizedBase
      canCheck={proposalIndex != null}
      missingRetries={2}
      onChainDataFetcher={getPublicProposal}
      serverPostUrl={`${apiPath}/${id}`}
    />
  );
}
