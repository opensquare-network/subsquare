import React, { useCallback } from "react";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { getExternalHash } from "next-common/utils/democracy/proposal/id";

export default function CheckUnFinalized({ id }) {
  const apiPath = usePostApiPath();
  const proposalHash = getExternalHash(id);
  const getExternalProposal = useCallback(
    async (api, checkPallet, signal) => {
      if (!proposalHash || !checkPallet("Democracy", "NextExternal")) {
        return;
      }

      const external = await api.query.Democracy.NextExternal.getValue({
        at: "best",
        signal,
      });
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
      canCheck={!!proposalHash}
      missingRetries={2}
      onChainDataFetcher={getExternalProposal}
      serverPostUrl={`${apiPath}/${id}`}
    />
  );
}
