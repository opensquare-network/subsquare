import React from "react";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { usePostResource } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";

export default function CheckUnFinalized({ id }) {
  const { papiPallet } = usePostResource().capabilities.bounty;
  const apiPath = usePostApiPath();
  return (
    <CheckUnFinalizedBase
      missingRetries={2}
      onChainDataFetcher={async (api, checkPallet, signal) => {
        if (!checkPallet(papiPallet, "Bounties")) {
          return;
        }

        return api.query[papiPallet].Bounties.getValue(Number(id), {
          at: "best",
          signal,
        });
      }}
      serverPostUrl={`${apiPath}/${id}`}
    />
  );
}
