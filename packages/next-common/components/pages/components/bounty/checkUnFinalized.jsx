import React from "react";
import { backendApi } from "next-common/services/nextApi";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { usePostResource } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";

export default function CheckUnFinalized({ id }) {
  const { papiPallet } = usePostResource().capabilities.bounty;
  const apiPath = usePostApiPath();
  return (
    <CheckUnFinalizedBase
      onChainDataFetcher={async (api, checkPallet) => {
        if (!checkPallet(papiPallet, "Bounties")) {
          return;
        }

        return api.query[papiPallet].Bounties.getValue(Number(id));
      }}
      serverPostFetcher={() => backendApi.fetch(`${apiPath}/${id}`)}
    />
  );
}
