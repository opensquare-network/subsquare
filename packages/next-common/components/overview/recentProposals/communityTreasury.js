import { getPostStatusColumn } from "next-common/components/postList/columns/status";
import { TreasuryTag } from "next-common/components/tags/state/treasury";
import { CHAIN } from "next-common/utils/constants";
import {
  getProposalPostTitleColumn,
  getRequestColumn,
  getVoteSummaryColumnPlaceholder,
} from "./columns";
import { overviewApi } from "next-common/services/url";
import { usePageProps } from "next-common/context/page";
import {
  getCommunityTreasuryMenu,
  Names,
} from "next-common/utils/consts/menu/communityTreasury";
import normalizeCommunityTreasuryProposalListItem from "next-common/utils/viewfuncs/treasury/normalizeCommunityTreasuryProposalListItem";

const itemOptions = {
  proposals: {
    api: {
      path: overviewApi.communityTreasuryProposals,
    },
    formatter(data) {
      return normalizeCommunityTreasuryProposalListItem(CHAIN, data);
    },
    StatusTag: TreasuryTag,
  },
};

export function useRecentProposalCommunityTreasury() {
  const { recentSummary, recentProposals } = usePageProps();
  const summary = recentSummary;

  const menu = getCommunityTreasuryMenu(summary);

  const items = menu.items
    ?.map((item) => {
      const options = itemOptions[item.value];

      if (options) {
        const initData = recentProposals[Names.communityTreasury]?.[item.value];

        return {
          ...item,
          ...options,
          api: {
            ...options.api,
            initData,
          },
          columns: [
            getProposalPostTitleColumn(),
            getRequestColumn(),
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
