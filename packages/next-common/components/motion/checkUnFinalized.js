import React, { useCallback } from "react";
import { backendApi } from "next-common/services/nextApi";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { useCollectivePallet } from "next-common/context/collective";
import { upperFirst } from "lodash-es";
import useMotionDetailConfig from "next-common/hooks/motion/useMotionDetailConfig";

export default function CheckUnFinalized({ id }) {
  const pallet = useCollectivePallet();
  const { apiPath } = useMotionDetailConfig();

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

      if (id?.match(/^[0-9]+$/)) {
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
      } else {
        // If id is a motion hash
        return await palletApi.ProposalOf.getValue(id);
      }
    },
    [id, pallet],
  );

  return (
    <CheckUnFinalizedBase
      onChainDataFetcher={findMotion}
      serverPostFetcher={() => backendApi.fetch(`${apiPath}/${id}`)}
    />
  );
}
