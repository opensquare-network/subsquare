import { useMemo } from "react";
import BigNumber from "bignumber.js";
import { backendApi } from "next-common/services/nextApi";
import { querySystemAccountBalanceWithPapi } from "next-common/utils/hooks/useAddressBalance";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";

const BOUNTY_STATUSES = ["Funded", "CuratorProposed", "Active"];

async function readBounties({ papi }) {
  const entries = await papi.query.Bounties.Bounties.getEntries();
  return entries
    .filter(({ value }) => BOUNTY_STATUSES.includes(value?.status?.type))
    .map(({ keyArgs, value }) => ({ index: keyArgs?.[0], ...value }));
}

export function useQueryBounties(papi) {
  const source = useMemo(() => (papi ? { papi } : null), [papi]);
  const result = useTreasuryQuery(source, readBounties);
  // Keep a pending list distinct from a failed read (null) and an empty list.
  const bounties = result ? result.value ?? null : undefined;

  return {
    bounties,
    bountiesCount: bounties?.length ?? null,
    isLoading: !result,
  };
}

async function readDetail({ index }) {
  if (index == null) {
    throw new Error("Missing bounty index");
  }
  const { result, error } = await backendApi.fetch(
    `treasury/bounties/${index}`,
  );
  if (error || !result?.onchainData) {
    throw new Error(`Missing data for bounty ${index}`);
  }
  return result.onchainData;
}

async function readDetails({ papi, bounties }) {
  const details = await Promise.all(bounties.map(readDetail));
  return { papi, details };
}

function sumBalances(balances) {
  let total = new BigNumber(0);
  for (const balance of balances) {
    const amount = new BigNumber(balance);
    if (!amount.isInteger() || amount.isNegative()) {
      return null;
    }
    total = total.plus(amount);
  }
  return total.toFixed();
}

async function readTotal({ papi, details }) {
  const balances = await Promise.all(
    details.map(({ address, meta }) =>
      address ? querySystemAccountBalanceWithPapi(papi, address) : meta?.value,
    ),
  );
  return sumBalances(balances);
}

export function useBountiesTotalBalance(bounties, papi) {
  const source = useMemo(
    () => (papi && bounties?.length ? { papi, bounties } : null),
    [papi, bounties],
  );
  // Only current details may start account reads, even after a reconnect.
  const details = useTreasuryQuery(source, readDetails);
  const total = useTreasuryQuery(details?.value, readTotal);

  if (bounties?.length === 0) {
    return { balance: "0", isLoading: false };
  }

  return {
    balance: total?.value ?? null,
    isLoading:
      !papi ||
      bounties === undefined ||
      (!!source && !details) ||
      (!!details?.value && !total),
  };
}
