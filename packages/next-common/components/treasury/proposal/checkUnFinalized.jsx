import React from "react";
import { backendApi } from "next-common/services/nextApi";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { useTreasuryPapiPallet } from "next-common/context/treasury";
import usePostApiPath from "next-common/context/post/usePostApiPath";

export default function CheckUnFinalized({ id }) {
  const pallet = useTreasuryPapiPallet();
  const apiPath = usePostApiPath();

  return (
    <CheckUnFinalizedBase
      onChainDataFetcher={async (api, checkPallet) => {
        if (!checkPallet(pallet, "Proposals")) {
          return;
        }

        return api.query[pallet].Proposals.getValue(Number(id));
      }}
      serverPostFetcher={() => backendApi.fetch(`${apiPath}/${id}`)}
    />
  );
}
