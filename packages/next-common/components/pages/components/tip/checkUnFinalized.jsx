import React from "react";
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
      canCheck={!!hash}
      missingRetries={2}
      onChainDataFetcher={async (api, checkPallet, signal) => {
        if (!hash || !checkPallet(pallet, storage)) {
          return;
        }

        return api.query[pallet][storage].getValue(hash, {
          at: "best",
          signal,
        });
      }}
      serverPostUrl={`${apiPath}/${id}`}
    />
  );
}
