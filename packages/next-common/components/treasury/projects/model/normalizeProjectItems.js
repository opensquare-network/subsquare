import BigNumber from "bignumber.js";
import { SYMBOL_DECIMALS } from "next-common/utils/consts/asset";
import { getAssetInfoFromAssetKind } from "next-common/utils/treasury/multiAssetBounty/assetKind";

const STABLECOIN_SYMBOLS = new Set(["USDC", "USDT", "HOLLAR"]);

function toTokenAmount(value, decimals = 0) {
  return BigNumber(value).dividedBy(Math.pow(10, decimals)).toString();
}

function buildProportionMap(projectItems = []) {
  return new Map(projectItems.map((item) => [item.id, item.proportion]));
}

export function normalizeItemsWithPrice(items, projectItems, getItemId) {
  if (!items) {
    return items;
  }

  const proportionMap = buildProportionMap(projectItems);
  return items.map((item) => {
    const proportion = proportionMap.get(getItemId(item)) ?? 1;
    const {
      submission: submissionPrice,
      final: finalPrice,
      current: currentPrice,
    } = item.onchainData?.price ?? {};
    const value = BigNumber(item.dValue);

    return {
      ...item,
      proportion,
      fiatAtSubmission: value.times(submissionPrice).toFixed(2),
      fiatAtFinal: value.times(finalPrice ?? currentPrice).toFixed(2),
    };
  });
}

export function normalizeProposals(proposals, projectItems = []) {
  return normalizeItemsWithPrice(
    proposals,
    projectItems,
    (proposal) => proposal.proposalIndex,
  );
}

export function normalizeChildBounties(childBounties, projectItems = []) {
  return normalizeItemsWithPrice(
    childBounties,
    projectItems,
    (childBounty) => childBounty.id,
  );
}

export function normalizeTips(tips, projectItems = []) {
  return normalizeItemsWithPrice(tips, projectItems, (tip) => tip.hash);
}

export function normalizeBounties(bounties, projectItems = []) {
  return normalizeItemsWithPrice(
    bounties,
    projectItems,
    (bounty) => bounty.bountyIndex,
  );
}

export function getSpendFiatValues(spend, chainDecimals) {
  const { assetKind, amount } = spend?.extracted ?? {};
  const {
    submission: submissionPrice,
    final: finalPrice,
    current: currentPrice,
  } = spend?.price ?? {};

  let fiatAtSubmission = BigNumber(0);
  let fiatAtFinal = BigNumber(0);

  if (assetKind?.type === "native") {
    const amountInToken = BigNumber(toTokenAmount(amount, chainDecimals));
    fiatAtSubmission = amountInToken.times(submissionPrice);
    fiatAtFinal = amountInToken.times(finalPrice ?? currentPrice);
  } else if (SYMBOL_DECIMALS[assetKind?.symbol]) {
    const amountInFiat = BigNumber(
      toTokenAmount(amount, SYMBOL_DECIMALS[assetKind.symbol]),
    );
    fiatAtSubmission = amountInFiat;
    fiatAtFinal = amountInFiat;
  }

  return {
    fiatAtSubmission: fiatAtSubmission.toFixed(2),
    fiatAtFinal: fiatAtFinal.toFixed(2),
  };
}

export function normalizeSpends(spends, projectItems = [], chainDecimals) {
  const proportionMap = buildProportionMap(projectItems);
  return spends.map((spend) => ({
    ...spend,
    proportion: proportionMap.get(spend.index) ?? 1,
    ...getSpendFiatValues(spend.onchainData, chainDecimals),
  }));
}

export function getMultiAssetBountyFiatValue(item, chainSettings) {
  const { assetKind, price } = item.onchainData ?? {};
  const { symbol, decimals, assetType } = getAssetInfoFromAssetKind(
    assetKind,
    chainSettings.decimals,
    chainSettings.symbol,
  );
  const amount = BigNumber(
    toTokenAmount(item.onchainData?.value ?? 0, decimals),
  );

  if (STABLECOIN_SYMBOLS.has(symbol)) {
    return amount.toFixed(2);
  }

  if (assetType === "native" || assetType === "crosschainNative") {
    return amount.times(price?.final ?? price?.current ?? 0).toFixed(2);
  }

  return "0";
}

function normalizeMultiAssetItems(
  items,
  projectItems,
  getItemId,
  chainSettings,
) {
  if (!items) {
    return items;
  }

  const proportionMap = buildProportionMap(projectItems);
  return items.map((item) => ({
    ...item,
    proportion: proportionMap.get(getItemId(item)) ?? 1,
    fiatAtFinal: getMultiAssetBountyFiatValue(item, chainSettings),
  }));
}

export function normalizeMultiAssetBounties(
  bounties,
  projectItems = [],
  chainSettings,
) {
  return normalizeMultiAssetItems(
    bounties,
    projectItems,
    (bounty) => bounty.bountyIndex,
    chainSettings,
  );
}

export function normalizeMultiAssetChildBounties(
  childBounties,
  projectItems = [],
  chainSettings,
) {
  return normalizeMultiAssetItems(
    childBounties,
    projectItems,
    (childBounty) => childBounty.index,
    chainSettings,
  );
}
