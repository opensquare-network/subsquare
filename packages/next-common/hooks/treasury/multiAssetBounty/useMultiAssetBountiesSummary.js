import { useMemo } from "react";
import { useContextPapi } from "next-common/context/papi";
import { usePageProps } from "next-common/context/page";
import { useChain, useChainSettings } from "next-common/context/chain";
import { backendApi } from "next-common/services/nextApi";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";
import { calculateMultiAssetBountiesSummary } from "next-common/utils/treasury/multiAssetBounty/summary";

async function readIndexes({ papi }) {
  const entries = await papi.query.MultiAssetBounties.Bounties.getEntries();
  return entries.map(({ keyArgs }) => {
    const index = keyArgs?.[0];
    if (!/^\d+$/.test(index) || !Number.isSafeInteger(Number(index))) {
      throw new Error("Invalid multi-asset bounty index");
    }
    return Number(index);
  });
}

function hasState(bounty) {
  return typeof bounty?.state === "string" && bounty.state.trim().length > 0;
}

async function readDetails({ indexes, activeBounties }) {
  const cards = new Map(
    activeBounties?.map((card) => [card.bountyIndex, card]),
  );
  return Promise.all(
    indexes.map(async (index) => {
      const card = cards.get(index);
      if (hasState(card)) return card;

      const { result, error } = await backendApi.fetch(
        `treasury/multi-asset-bounties/${index}`,
      );
      // Without a status we cannot tell which count would be incomplete.
      if (error || !hasState(result)) {
        throw new Error(`Missing multi-asset bounty ${index}`);
      }
      return result;
    }),
  );
}

export function useMultiAssetBountiesSummary() {
  const { api: papi, connectionError } = useContextPapi();
  const chain = useChain();
  const { activeBounties } = usePageProps();
  const { decimals, symbol } = useChainSettings();

  const source = useMemo(() => (papi ? { papi, chain } : null), [papi, chain]);
  const list = useTreasuryQuery(source, readIndexes);
  const indexes = list?.value;
  const detailSource = useMemo(
    () => (indexes ? { indexes, activeBounties } : null),
    [indexes, activeBounties],
  );
  const details = useTreasuryQuery(detailSource, readDetails);
  const summary = useMemo(
    () =>
      details?.value
        ? calculateMultiAssetBountiesSummary(details.value, decimals, symbol)
        : null,
    [details, decimals, symbol],
  );

  return {
    summary,
    isLoading: !connectionError && (!list || (!!indexes && !details)),
  };
}
