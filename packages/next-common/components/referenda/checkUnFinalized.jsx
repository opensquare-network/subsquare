import React from "react";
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
      missingRetries={2}
      onChainDataFetcher={async (api, checkPallet, signal) => {
        if (!checkPallet(pallet, "ReferendumInfoFor")) {
          return;
        }

        // Submitted redirects on inclusion. The finalized head can still
        // predate the referendum, and this node's best head may also lag.
        return api.query[pallet].ReferendumInfoFor.getValue(Number(id), {
          at: "best",
          signal,
        });
      }}
      serverPostUrl={`${apiPath}/${id}`}
    />
  );
}
