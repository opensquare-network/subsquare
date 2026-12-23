import { CHAIN } from "next-common/utils/constants";
import { getTechCommMenu, Names } from "next-common/utils/consts/menu/tc";
import {
  getProposalPostTitleColumn,
  getVoteSummaryColumnPlaceholder,
} from "./columns";
import getMotionStatusColumn from "./columns/motionStatus";
import normalizeTechCommMotionListItem from "next-common/utils/viewfuncs/collective/normalizeTechCommMotionListItem";
import { overviewApi } from "next-common/services/url";
import { usePageProps } from "next-common/context/page";

const itemOptions = {
  techCommProposals: {
    api: {
      path: overviewApi.tcMotions,
    },
    formatter: (data) => normalizeTechCommMotionListItem(CHAIN, data),
  },
};

export function useRecentProposalTechComm() {
  const { recentSummary, recentProposals } = usePageProps();
  const summary = recentSummary;

  const menu = getTechCommMenu(summary);

  const items = menu.items
    .map((item) => {
      const options = itemOptions[item.value];

      if (options) {
        return {
          ...item,
          ...options,
          api: {
            ...options.api,
            initData: recentProposals[Names.techComm]?.[item.value],
          },
          columns: [
            getProposalPostTitleColumn(),
            { className: "w-40" },
            getVoteSummaryColumnPlaceholder(),
            getMotionStatusColumn(),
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
