import { useMemo } from "react";
import { useContextPapiApi } from "next-common/context/papi";
import { usePageProps } from "next-common/context/page";
import { backendApi } from "next-common/services/nextApi";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";
import { calculateBountiesSummary, isBountyAmount } from "./bountiesSummary";

async function readIndices({ papi }) {
  const entries = await papi.query.Bounties.Bounties.getEntries();
  return entries.map(({ keyArgs }) => {
    const index = keyArgs?.[0];
    if (index == null) throw new Error("Missing bounty index");
    return index;
  });
}

function hasSummaryData(bounty) {
  const { state, onchainData } = bounty ?? {};
  if (typeof state !== "string" || !state.trim()) return false;
  const { address, value } = onchainData ?? {};
  return address
    ? typeof address === "string" && !!address.trim()
    : isBountyAmount(value);
}

async function readDetails({ papi, indices, activeBounties }) {
  const cards = new Map(
    (activeBounties ?? []).map((card) => [String(card?.bountyIndex), card]),
  );
  const bounties = await Promise.all(
    indices.map(async (index) => {
      const card = cards.get(String(index));
      if (hasSummaryData(card)) return card;

      const { result, error } = await backendApi.fetch(
        `treasury/bounties/${index}`,
      );
      if (error || !hasSummaryData(result)) {
        throw new Error(`Missing data for bounty ${index}`);
      }
      return result;
    }),
  );
  return { papi, bounties };
}

async function readSummary({ papi, bounties }) {
  const balances = await Promise.all(
    bounties.map(async ({ state, onchainData: { address, value } }) => {
      const amount = address
        ? (await papi.query.System.Account.getValue(address))?.data?.free
        : value;
      return { state, amount };
    }),
  );
  return calculateBountiesSummary(balances);
}

export function useBountiesSummary() {
  const papi = useContextPapiApi();
  const { activeBounties } = usePageProps();
  const source = useMemo(() => (papi ? { papi } : null), [papi]);
  const list = useTreasuryQuery(source, readIndices);
  const indices = list?.value;
  const detailSource = useMemo(
    () => (indices?.length ? { papi, indices, activeBounties } : null),
    [papi, indices, activeBounties],
  );
  const details = useTreasuryQuery(detailSource, readDetails);
  const summary = useTreasuryQuery(details?.value, readSummary);

  if (indices?.length === 0) {
    return { ...calculateBountiesSummary([]), isLoading: false };
  }

  return {
    groupedTotal: summary?.value?.groupedTotal ?? null,
    totalBalance: summary?.value?.totalBalance ?? null,
    isLoading:
      !list || (!!detailSource && !details) || (!!details?.value && !summary),
  };
}
