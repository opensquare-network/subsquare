import { getPostStatusColumn } from "next-common/components/postList/columns/status";
import AnnouncementTag from "next-common/components/tags/state/announcement";
import { getAllianceMenu, Names } from "next-common/utils/consts/menu/alliance";
import {
  getProposalPostTitleColumn,
  getVoteSummaryColumnPlaceholder,
} from "./columns";
import getMotionStatusColumn from "./columns/motionStatus";
import normalizeAllianceMotion from "next-common/utils/viewfuncs/alliance/allianceMotion";
import normalizeAllianceAnnouncement from "next-common/utils/viewfuncs/alliance/allianceAnnouncement";
import { overviewApi } from "next-common/services/url";
import { usePageProps } from "next-common/context/page";

const itemOptions = {
  allianceMotions: {
    api: {
      path: overviewApi.allianceMotions,
    },
    formatter: normalizeAllianceMotion,
    statusColumn: getMotionStatusColumn,
  },
  allianceAnnouncements: {
    api: {
      path: overviewApi.allianceAnnouncements,
    },
    formatter: normalizeAllianceAnnouncement,
    statusColumn: () => getPostStatusColumn(AnnouncementTag),
  },
};

export function useRecentProposalAlliance() {
  const { recentSummary, recentProposals } = usePageProps();
  const summary = recentSummary;

  const menu = getAllianceMenu(summary);

  const items = menu.items
    .map((item) => {
      const options = itemOptions[item.value];

      if (options) {
        return {
          ...item,
          ...options,
          api: {
            ...options?.api,
            initData: recentProposals[Names.alliance]?.[item.value],
          },
          columns: [
            getProposalPostTitleColumn(),
            { className: "w-40" },
            getVoteSummaryColumnPlaceholder(),
            options.statusColumn(),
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
