import { getPostStatusColumn } from "next-common/components/postList/columns/status";
import {
  TreasuryTag,
  SpendTag,
  BountyTag,
  ChildBountyTag,
  TipTag,
} from "next-common/components/tags/state/treasury";
import { CHAIN } from "next-common/utils/constants";
import { getTreasuryMenu } from "next-common/utils/consts/menu/treasury";
import normalizeTreasuryProposalListItem from "next-common/utils/viewfuncs/treasury/normalizeProposalListItem";
import {
  getProposalPostTitleColumn,
  getRequestColumn,
  getSpendRequestColumn,
  getVoteSummaryColumnPlaceholder,
} from "./columns";
import normalizeBountyListItem from "next-common/utils/viewfuncs/treasury/normalizeBountyListItem";
import normalizeTipListItem from "next-common/utils/viewfuncs/treasury/normalizeTipListItem";
import { overviewApi } from "next-common/services/url";
import { usePageProps } from "next-common/context/page";
import normalizeTreasurySpendListItem from "next-common/utils/viewfuncs/treasury/normalizeTreasurySpendListItem";
import normalizeChildBountyListItem from "next-common/utils/viewfuncs/treasury/normalizeChildBountyListItem";

const itemOptions = {
  proposals: {
    api: {
      path: overviewApi.treasuryProposals,
    },
    formatter(data) {
      return normalizeTreasuryProposalListItem(CHAIN, data);
    },
    StatusTag: TreasuryTag,
  },
  spends: {
    api: {
      path: overviewApi.treasurySpends,
    },
    formatter(data) {
      return normalizeTreasurySpendListItem(CHAIN, data);
    },
    StatusTag: SpendTag,
  },
  bounties: {
    api: {
      path: overviewApi.treasuryBounties,
    },
    formatter(data) {
      return normalizeBountyListItem(CHAIN, data);
    },
    StatusTag: BountyTag,
  },
  "child-bounties": {
    api: {
      path: overviewApi.treasuryChildBounties,
    },
    formatter(data) {
      return normalizeChildBountyListItem(CHAIN, data);
    },
    StatusTag: ChildBountyTag,
  },
  tips: {
    api: {
      path: overviewApi.treasuryTips,
    },
    formatter(data) {
      return normalizeTipListItem(CHAIN, data);
    },
    StatusTag: TipTag,
  },
};

const treasuryTooltipContent = {
  spends: "Approved proposals with funds already paid out.",
  proposals: "Pending funding requests from the community.",
  bounties: "Rewarded budget to achieve specific goals.",
  "child-bounties": "Smaller spend sunder a bounty.",
  tips: "One-time small rewards given for valuable contributions",
};

export function useRecentProposalTreasury() {
  const { recentSummary, recentProposals } = usePageProps();
  const summary = recentSummary;

  const menu = getTreasuryMenu(summary);

  const items = menu.items
    ?.map((item) => {
      const options = itemOptions[item.value];

      let requestColumn = getRequestColumn();
      if (item.value === "tips") {
        requestColumn.name = "Value";
      }
      if (item.value === "spends") {
        requestColumn = getSpendRequestColumn();
      }

      if (options) {
        return {
          ...item,
          ...options,
          tooltip: treasuryTooltipContent[item.value],
          api: {
            ...options.api,
            initData: recentProposals.treasury?.[item.value],
          },
          columns: [
            getProposalPostTitleColumn(),
            requestColumn,
            getVoteSummaryColumnPlaceholder(),
            getPostStatusColumn(options.StatusTag),
          ],
        };
      }
    })
    .filter(Boolean);

  return {
    ...menu,
    items,
  };
}
