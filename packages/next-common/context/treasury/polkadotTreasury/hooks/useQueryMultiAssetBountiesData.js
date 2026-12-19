import { useMemo } from "react";
import BigNumber from "bignumber.js";
import { backendApi } from "next-common/services/nextApi";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";
import {
  getAssetInfoFromPapiAssetKind,
  extractPapiAssetId,
} from "next-common/utils/treasury/multiAssetBounty/papiAssetKind";

const ACTIVE_STATUSES = ["FundingAttempted", "Funded", "Active"];

async function readBounties({ papi, checkPallet }) {
  if (!checkPallet("MultiAssetBounties", "Bounties")) return [];

  const entries = await papi.query.MultiAssetBounties.Bounties.getEntries();
  return entries
    .filter(({ value }) => ACTIVE_STATUSES.includes(value?.status?.type))
    .map(({ keyArgs, value }) => ({ index: keyArgs?.[0], ...value }));
}

export function useQueryMultiAssetsBounties(papi, checkPallet) {
  const source = useMemo(
    () => (papi ? { papi, checkPallet } : null),
    [papi, checkPallet],
  );
  const result = useTreasuryQuery(source, readBounties);
  const bounties = result ? result.value ?? null : undefined;

  return {
    bounties,
    bountiesCount: bounties?.length ?? null,
    isLoading: !result,
  };
}

async function readDetail({ index, asset_kind }, chainDecimals, chainSymbol) {
  if (index == null) throw new Error("Missing multi-asset bounty index");
  const { result, error } = await backendApi.fetch(
    `treasury/multi-asset-bounties/${index}`,
  );
  const address = result?.onchainData?.address;
  if (error || !address?.trim()) {
    throw new Error(`Missing address for bounty ${index}`);
  }

  const assetId = extractPapiAssetId(asset_kind);
  const { symbol, decimals } = getAssetInfoFromPapiAssetKind(
    asset_kind,
    chainDecimals,
    chainSymbol,
  );
  // Unknown indexed assets fall back to the chain symbol in the display helper.
  if (
    !symbol ||
    decimals == null ||
    (assetId != null && symbol === chainSymbol)
  ) {
    throw new Error(`Unsupported asset for bounty ${index}`);
  }
  return { address, assetId, symbol, decimals };
}

async function readDetails({ papi, bounties, chainDecimals, chainSymbol }) {
  const details = await Promise.all(
    bounties.map((bounty) => readDetail(bounty, chainDecimals, chainSymbol)),
  );
  return { papi, details };
}

function parseBalance(value) {
  if (
    (typeof value !== "bigint" &&
      typeof value !== "string" &&
      !Number.isSafeInteger(value)) ||
    !/^\d+$/.test(value)
  ) {
    throw new Error("Invalid bounty balance");
  }
  return new BigNumber(value);
}

async function readBalance(papi, { address, assetId, symbol, decimals }) {
  if (assetId != null) {
    const account = await papi.query.Assets.Account.getValue(assetId, address);
    const balance = parseBalance(account == null ? 0 : account.balance);
    return { symbol, decimals, balance };
  }

  const { data } = await papi.query.System.Account.getValue(address);
  const balance = parseBalance(data.free).plus(parseBalance(data.reserved));
  return { symbol, decimals, balance };
}

function sumByAsset(balances) {
  const totals = {};
  for (const { symbol, decimals, balance } of balances) {
    const total = balance.plus(totals[symbol]?.total ?? 0);
    totals[symbol] = { symbol, decimals, total };
  }
  return totals;
}

async function readTotals({ papi, details }) {
  const balances = await Promise.all(
    details.map((detail) => readBalance(papi, detail)),
  );
  return sumByAsset(balances);
}

export function useMultiAssetsBountiesTotalBalance(
  bounties,
  papi,
  chainDecimals,
  chainSymbol,
) {
  const source = useMemo(
    () =>
      papi && bounties?.length
        ? { papi, bounties, chainDecimals, chainSymbol }
        : null,
    [papi, bounties, chainDecimals, chainSymbol],
  );
  const details = useTreasuryQuery(source, readDetails);
  const totals = useTreasuryQuery(details?.value, readTotals);

  if (bounties?.length === 0) {
    return { totalByAsset: {}, isLoading: false };
  }
  return {
    totalByAsset: totals?.value ?? null,
    isLoading:
      !papi ||
      bounties === undefined ||
      (!!source && !details) ||
      (!!details?.value && !totals),
  };
}
