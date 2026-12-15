import React, { useCallback } from "react";
import { backendApi } from "next-common/services/nextApi";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { getExternalHash } from "next-common/utils/democracy/proposal/id";

export default function CheckUnFinalized({ id }) {
  const apiPath = usePostApiPath();
  const proposalHash = getExternalHash(id);
  const getExternalProposal = useCallback(
    async (api, checkPallet) => {
      if (!proposalHash || !checkPallet("Democracy", "NextExternal")) {
        return;
      }

      const external = await api.query.Democracy.NextExternal.getValue();
      if (!external) return;
      const [proposal] = external;
      const hash =
        typeof proposal === "string" ? proposal : proposal?.value?.hash;
      if (hash !== proposalHash) return;
      return external;
    },
    [proposalHash],
  );

  return (
    <CheckUnFinalizedBase
      onChainDataFetcher={getExternalProposal}
      serverPostFetcher={() => backendApi.fetch(`${apiPath}/${id}`)}
    />
  );
}
