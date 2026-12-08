import { useMemo } from "react";
import normalizeBountyListItem from "next-common/utils/viewfuncs/treasury/normalizeBountyListItem";
import normalizeChildBountyListItem from "next-common/utils/viewfuncs/treasury/normalizeChildBountyListItem";
import normalizeMultiAssetBountyListItem from "next-common/utils/viewfuncs/treasury/normalizeMultiAssetBountyListItem";
import normalizeMultiAssetChildBountyListItem from "next-common/utils/viewfuncs/treasury/normalizeMultiAssetChildBountyListItem";
import normalizeTipListItem from "next-common/utils/viewfuncs/treasury/normalizeTipListItem";
import normalizeTreasuryProposalListItem from "next-common/utils/viewfuncs/treasury/normalizeProposalListItem";
import normalizeTreasurySpendListItem from "next-common/utils/viewfuncs/treasury/normalizeTreasurySpendListItem";
import getChainSettings from "next-common/utils/consts/settings";
import { CHAIN } from "next-common/utils/constants";
import {
  normalizeBounties,
  normalizeChildBounties,
  normalizeMultiAssetBounties,
  normalizeMultiAssetChildBounties,
  normalizeProposals,
  normalizeSpends,
  normalizeTips,
} from "../model/normalizeProjectItems";
import useTreasuryItems from "./useTreasuryItems";

const EMPTY_LIST = [];

function useProjectIndexes(lists) {
  const {
    proposalList,
    spendList,
    childBountyList,
    tipList,
    bountyList,
    multiAssetBountyList,
    multiAssetChildBountyList,
  } = lists;

  return useMemo(
    () => ({
      proposalIndexes: proposalList.map((item) => item.id),
      spendIndexes: spendList.map((item) => item.id),
      childBountyIndexes: childBountyList.map((item) => item.id),
      tipIndexes: tipList.map((item) => item.hash),
      bountyIndexes: bountyList.map((item) => item.id),
      multiAssetBountyIndexes: multiAssetBountyList.map((item) => item.id),
      multiAssetChildBountyIndexes: multiAssetChildBountyList.map(
        (item) => item.id,
      ),
    }),
    [
      proposalList,
      spendList,
      childBountyList,
      tipList,
      bountyList,
      multiAssetBountyList,
      multiAssetChildBountyList,
    ],
  );
}

export default function useProjectDetailData(projectLists) {
  const lists = {
    proposalList: projectLists.proposalList ?? EMPTY_LIST,
    spendList: projectLists.spendList ?? EMPTY_LIST,
    childBountyList: projectLists.childBountyList ?? EMPTY_LIST,
    tipList: projectLists.tipList ?? EMPTY_LIST,
    bountyList: projectLists.bountyList ?? EMPTY_LIST,
    multiAssetBountyList: projectLists.multiAssetBountyList ?? EMPTY_LIST,
    multiAssetChildBountyList:
      projectLists.multiAssetChildBountyList ?? EMPTY_LIST,
  };
  const indexes = useProjectIndexes(lists);

  const { items: proposals, loading: proposalsLoading } = useTreasuryItems({
    indexes: indexes.proposalIndexes,
    apiPath: "/treasury/proposals",
    normalizeItem: normalizeTreasuryProposalListItem,
  });
  const { items: spends, loading: spendsLoading } = useTreasuryItems({
    indexes: indexes.spendIndexes,
    apiPath: "/treasury/spends",
    normalizeItem: normalizeTreasurySpendListItem,
  });
  const { items: childBounties, loading: childBountiesLoading } =
    useTreasuryItems({
      indexes: indexes.childBountyIndexes,
      apiPath: "/treasury/child-bounties",
      normalizeItem: normalizeChildBountyListItem,
    });
  const { items: tips, loading: tipsLoading } = useTreasuryItems({
    indexes: indexes.tipIndexes,
    apiPath: "/treasury/tips",
    normalizeItem: normalizeTipListItem,
  });
  const { items: bounties, loading: bountiesLoading } = useTreasuryItems({
    indexes: indexes.bountyIndexes,
    apiPath: "/treasury/bounties",
    normalizeItem: normalizeBountyListItem,
  });
  const { items: multiAssetBounties, loading: multiAssetBountiesLoading } =
    useTreasuryItems({
      indexes: indexes.multiAssetBountyIndexes,
      apiPath: "/treasury/multi-asset-bounties",
      normalizeItem: normalizeMultiAssetBountyListItem,
    });
  const {
    items: multiAssetChildBounties,
    loading: multiAssetChildBountiesLoading,
  } = useTreasuryItems({
    indexes: indexes.multiAssetChildBountyIndexes,
    apiPath: "/treasury/multi-asset-child-bounties",
    normalizeItem: normalizeMultiAssetChildBountyListItem,
  });

  const chainSettings = getChainSettings(CHAIN);
  const normalizedItems = {
    proposals: useMemo(
      () => normalizeProposals(proposals, lists.proposalList),
      [proposals, lists.proposalList],
    ),
    spends: useMemo(
      () => normalizeSpends(spends, lists.spendList, chainSettings.decimals),
      [spends, lists.spendList, chainSettings.decimals],
    ),
    childBounties: useMemo(
      () => normalizeChildBounties(childBounties, lists.childBountyList),
      [childBounties, lists.childBountyList],
    ),
    tips: useMemo(
      () => normalizeTips(tips, lists.tipList),
      [tips, lists.tipList],
    ),
    bounties: useMemo(
      () => normalizeBounties(bounties, lists.bountyList),
      [bounties, lists.bountyList],
    ),
    multiAssetBounties: useMemo(
      () =>
        normalizeMultiAssetBounties(
          multiAssetBounties,
          lists.multiAssetBountyList,
          chainSettings,
        ),
      [multiAssetBounties, lists.multiAssetBountyList, chainSettings],
    ),
    multiAssetChildBounties: useMemo(
      () =>
        normalizeMultiAssetChildBounties(
          multiAssetChildBounties,
          lists.multiAssetChildBountyList,
          chainSettings,
        ),
      [multiAssetChildBounties, lists.multiAssetChildBountyList, chainSettings],
    ),
  };

  return {
    ...normalizedItems,
    ...indexes,
    proposalsLoading,
    spendsLoading,
    childBountiesLoading,
    tipsLoading,
    bountiesLoading,
    multiAssetBountiesLoading,
    multiAssetChildBountiesLoading,
  };
}
