import React from "react";
import { backendApi } from "next-common/services/nextApi";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { upperFirst } from "lodash-es";
import { useReferendaPallet } from "next-common/context/referenda/pallet";
import usePostApiPath from "next-common/context/post/usePostApiPath";

export default function CheckUnFinalized({ id }) {
  const pallet = upperFirst(useReferendaPallet());
  const apiPath = usePostApiPath();

  return (
    <CheckUnFinalizedBase
      key={id}
      onChainDataFetcher={async (api, checkPallet) => {
        if (!checkPallet(pallet, "ReferendumInfoFor")) {
          return;
        }

        return api.query[pallet].ReferendumInfoFor.getValue(parseInt(id));
      }}
      serverPostFetcher={() => backendApi.fetch(`${apiPath}/${id}`)}
    />
  );
}
