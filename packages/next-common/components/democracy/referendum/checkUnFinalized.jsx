import React, { useCallback } from "react";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { isNumericId, isObjectId } from "next-common/utils/routeParams";

export default function CheckUnFinalized({ id }) {
  const apiPath = usePostApiPath();
  const canCheck =
    !isObjectId(id) && isNumericId(id) && Number.isSafeInteger(Number(id));
  const onChainDataFetcher = useCallback(
    async (api, checkPallet, signal) => {
      if (!canCheck || !checkPallet("Democracy", "ReferendumInfoOf")) {
        return;
      }

      return api.query.Democracy.ReferendumInfoOf.getValue(Number(id), {
        at: "best",
        signal,
      });
    },
    [id, canCheck],
  );
  return (
    <CheckUnFinalizedBase
      canCheck={canCheck}
      missingRetries={2}
      onChainDataFetcher={onChainDataFetcher}
      serverPostUrl={`${apiPath}/${id}`}
    />
  );
}
