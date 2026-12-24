import React, { useCallback } from "react";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { useCollectivePallet } from "next-common/context/collective";
import { useContextPapi } from "next-common/context/papi";
import { upperFirst } from "lodash-es";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import {
  isNumericId,
  isBlockHashId,
  isBlockHeightHashId,
  isObjectId,
} from "next-common/utils/routeParams";

export default function CheckUnFinalized({ id }) {
  const pallet = useCollectivePallet();
  const { client } = useContextPapi();
  const apiPath = usePostApiPath();

  const findMotion = useCallback(
    async (api, checkPallet, signal) => {
      const papiPallet = upperFirst(pallet);
      if (!checkPallet(papiPallet, "ProposalOf")) {
        return;
      }

      const palletApi = api.query[papiPallet];
      if (!palletApi) {
        return;
      }

      if (isObjectId(id)) return;
      if (isNumericId(id)) {
        // If id is a motion index
        if (
          !checkPallet(papiPallet, "Proposals") ||
          !checkPallet(papiPallet, "Voting")
        ) {
          return;
        }

        // The active hashes, vote indices and proposal must describe one head.
        const [head] = await client.getBestBlocks();
        if (signal.aborted) return;
        const options = { at: head.hash, signal };
        const allMotions = await palletApi.Proposals.getValue(options);
        if (!allMotions) return;
        const allVotingEntries = await palletApi.Voting.getEntries(options);
        for (const {
          keyArgs: [hash],
          value: voting,
        } of allVotingEntries) {
          if (
            voting &&
            voting.index === parseInt(id) &&
            allMotions.some((h) => h === hash)
          ) {
            return palletApi.ProposalOf.getValue(hash, options);
          }
        }
      } else if (isBlockHeightHashId(id) || isBlockHashId(id)) {
        const hash = id.split("_").at(-1);
        return palletApi.ProposalOf.getValue(hash, { at: "best", signal });
      }
    },
    [id, pallet, client],
  );

  return (
    <CheckUnFinalizedBase
      key={id}
      canCheck={!isObjectId(id)}
      missingRetries={2}
      onChainDataFetcher={findMotion}
      serverPostUrl={`${apiPath}/${id}`}
    />
  );
}
