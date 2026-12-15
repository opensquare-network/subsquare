import React from "react";
import { backendApi } from "next-common/services/nextApi";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { getTipHash } from "next-common/utils/treasury/tip/id";
import { tipDetailConfig } from "next-common/utils/treasury/tip/detailConfig";
import { upperFirst } from "lodash-es";

const pallet = upperFirst(tipDetailConfig.pallet);
const storage = upperFirst(tipDetailConfig.storage);

export default function CheckUnFinalized({ id }) {
  const apiPath = usePostApiPath();
  const hash = getTipHash(id);
  return (
    <CheckUnFinalizedBase
      onChainDataFetcher={async (api, checkPallet) => {
        if (!hash || !checkPallet(pallet, storage)) {
          return;
        }

        return api.query[pallet][storage].getValue(hash);
      }}
      serverPostFetcher={() => backendApi.fetch(`${apiPath}/${id}`)}
    />
  );
}
