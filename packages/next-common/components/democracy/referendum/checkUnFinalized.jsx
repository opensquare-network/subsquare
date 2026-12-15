import React, { useCallback } from "react";
import { backendApi } from "next-common/services/nextApi";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { isNumericId, isObjectId } from "next-common/utils/routeParams";

export default function CheckUnFinalized({ id }) {
  const apiPath = usePostApiPath();
  const onChainDataFetcher = useCallback(
    async (api, checkPallet) => {
      if (
        isObjectId(id) ||
        !isNumericId(id) ||
        !Number.isSafeInteger(Number(id)) ||
        !checkPallet("Democracy", "ReferendumInfoOf")
      ) {
        return;
      }

      return api.query.Democracy.ReferendumInfoOf.getValue(Number(id));
    },
    [id],
  );
  const serverPostFetcher = useCallback(
    () => backendApi.fetch(`${apiPath}/${id}`),
    [apiPath, id],
  );
  return (
    <CheckUnFinalizedBase
      onChainDataFetcher={onChainDataFetcher}
      serverPostFetcher={serverPostFetcher}
    />
  );
}
