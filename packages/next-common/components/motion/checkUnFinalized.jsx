import React, { useCallback } from "react";
import { backendApi } from "next-common/services/nextApi";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { useCollectivePallet } from "next-common/context/collective";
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
  const apiPath = usePostApiPath();

  const findMotion = useCallback(
    async (api, checkPallet) => {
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

        const allMotions = await palletApi.Proposals.getValue();
        if (!allMotions) return;
        const allVotingEntries = await palletApi.Voting.getEntries();
        for (const {
          keyArgs: [hash],
          value: voting,
        } of allVotingEntries) {
          if (
            voting &&
            voting.index === parseInt(id) &&
            allMotions.some((h) => h === hash)
          ) {
            return await palletApi.ProposalOf.getValue(hash);
          }
        }
      } else if (isBlockHeightHashId(id) || isBlockHashId(id)) {
        const hash = id.split("_").at(-1);
        return palletApi.ProposalOf.getValue(hash);
      }
    },
    [id, pallet],
  );

  return (
    <CheckUnFinalizedBase
      key={id}
      onChainDataFetcher={findMotion}
      serverPostFetcher={() => backendApi.fetch(`${apiPath}/${id}`)}
    />
  );
}
