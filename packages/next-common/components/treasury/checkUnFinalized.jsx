import React from "react";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { useTreasuryPapiPallet } from "next-common/context/treasury";
import usePostApiPath from "next-common/context/post/usePostApiPath";

export default function CheckUnFinalized({ id, storage }) {
  const pallet = useTreasuryPapiPallet();
  const apiPath = usePostApiPath();

  return (
    <CheckUnFinalizedBase
      missingRetries={2}
      onChainDataFetcher={async (api, checkPallet, signal) => {
        if (!checkPallet(pallet, storage)) {
          return;
        }

        return api.query[pallet][storage].getValue(Number(id), {
          at: "best",
          signal,
        });
      }}
      serverPostUrl={`${apiPath}/${id}`}
    />
  );
}
