import React from "react";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { usePostResource } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { parseChildBountyId } from "next-common/utils/viewfuncs/treasury/childBounty";

export default function CheckUnFinalized({ id }) {
  const { papiPallet } = usePostResource().capabilities.childBounty;
  const apiPath = usePostApiPath();
  const route = parseChildBountyId(id);
  return (
    <CheckUnFinalizedBase
      canCheck={!!route}
      missingRetries={2}
      onChainDataFetcher={async (api, checkPallet, signal) => {
        if (!route || !checkPallet(papiPallet, "ChildBounties")) {
          return;
        }

        return api.query[papiPallet].ChildBounties.getValue(
          route.parentBountyId,
          route.index,
          { at: "best", signal },
        );
      }}
      serverPostUrl={`${apiPath}/${id}`}
    />
  );
}
