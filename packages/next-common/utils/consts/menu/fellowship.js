import { startCase, sumBy } from "lodash-es";
import { MenuFellowship } from "@osn/icons/subsquare";
import getChainSettings from "../settings";
import { collectivesCommonNames } from "next-common/utils/consts/menu/common/collectives";
import { isCollectivesChain } from "next-common/utils/chain";

export const Names = {
  fellowship: "FELLOWSHIP",
  ...collectivesCommonNames,
};

function getFellowshipMembersMenu() {
  const { modules } = getChainSettings(process.env.NEXT_PUBLIC_CHAIN);
  if (!modules?.fellowship?.core) {
    return null;
  }

  return {
    value: "fellowship-members",
    name: Names.members,
    pathname: "/fellowship/members",
    extraMatchNavMenuActivePathnames: [
      "/fellowship/members/params",
      "/fellowship/members/feeds",
    ],
  };
}

function getNonCoreFellowshipMembersMenu() {
  const { modules } = getChainSettings(process.env.NEXT_PUBLIC_CHAIN);
  if (modules?.fellowship?.core) {
    return null;
  }

  return {
    value: "fellowship-members",
    name: Names.members,
    pathname: "/fellowship/members",
  };
}

function getFellowshipEvidencesMenu(overviewSummary) {
  const { modules } = getChainSettings(process.env.NEXT_PUBLIC_CHAIN);
  if (!modules?.fellowship?.core) {
    return null;
  }

  const fellowshipEvidences = overviewSummary?.fellowshipEvidences || {};

  return {
    value: "fellowship-evidences",
    name: "Evidences",
    pathname: "/fellowship/evidences",
    activeCount: fellowshipEvidences.active || 0,
    extraMatchNavMenuActivePathnames: [
      "/fellowship/members/[id]/evidences/[evidenceId]",
    ],
  };
}

function getFellowshipFeedsMenu() {
  const { modules } = getChainSettings(process.env.NEXT_PUBLIC_CHAIN);
  if (!modules?.fellowship?.core) {
    return null;
  }

  return {
    value: "fellowship-feeds",
    name: "Feeds",
    pathname: "/fellowship/feeds",
    extraMatchNavMenuActivePathnames: ["/fellowship/feeds"],
  };
}

function getFellowshipSalaryMenu() {
  const { modules } = getChainSettings(process.env.NEXT_PUBLIC_CHAIN);
  if (!modules?.fellowship?.core) {
    return null;
  }

  return {
    value: "fellowship-salary",
    name: Names.salary,
    pathname: "/fellowship/salary",
    extraMatchNavMenuActivePathnames: [
      "/fellowship/salary/feeds",
      "/fellowship/salary/claimants",
      "/fellowship/salary/cycles/[...params]",
    ],
  };
}

function getFellowshipManifestoMenu() {
  if (!isCollectivesChain(process.env.NEXT_PUBLIC_CHAIN)) {
    return null;
  }

  return {
    value: "fellowship-manifesto",
    name: "Manifesto",
    pathname:
      "https://github.com/polkadot-fellows/manifesto/blob/main/manifesto.pdf",
  };
}

function getFellowshipStatisticsMenu() {
  if (!isCollectivesChain(process.env.NEXT_PUBLIC_CHAIN)) {
    return null;
  }

  return {
    value: "fellowship-statistics",
    name: Names.statistics,
    pathname: "/fellowship/statistics",
  };
}

function getFellowshipReferendaMenu(
  fellowshipTracks = [],
  currentTrackId,
  totalActiveCount,
) {
  const resolveFellowshipTrackItem = (track) => {
    return {
      value: track.id,
      name: startCase(track.name),
      pathname: `/fellowship/tracks/${track.id}`,
      activeCount: track.activeCount,
      icon: `[${track.id}]`,
      extraMatchNavMenuActivePathnames: [
        track.id === currentTrackId && "/fellowship/referenda/[id]",
      ].filter(Boolean),
    };
  };

  const trackItems = fellowshipTracks.map(resolveFellowshipTrackItem);

  return {
    value: "fellowship-referenda",
    name: "Referenda",
    extraMatchNavMenuActivePathnames: [
      "/fellowship",
      "/fellowship/referenda/[id]",
      "/fellowship/referenda/statistics",
      "/fellowship/tracks/[id]",
    ],
    activeCount: totalActiveCount,
    pathname: "/fellowship",
    hideItemsOnMenu: true,
    items: [
      {
        value: "all",
        name: Names.all,
        pathname: "/fellowship",
        extraMatchNavMenuActivePathnames: [
          "/fellowship",
          "/fellowship/referenda/statistics",
        ],
        activeCount: totalActiveCount,
        excludeToSumActives: true,
      },
      ...trackItems,
    ],
  };
}

function getFellowshipTreasuryMenu(overviewSummary) {
  const { modules } = getChainSettings(process.env.NEXT_PUBLIC_CHAIN);
  if (!modules?.fellowshipTreasury) {
    return null;
  }

  const fellowshipTreasurySpends =
    overviewSummary?.fellowshipTreasurySpends || {};
  return {
    value: "fellowship-treasury-spends",
    name: Names.treasurySpends,
    extraMatchNavMenuActivePathnames: [
      "/fellowship/treasury/spends",
      "/fellowship/treasury/spends/[id]",
    ],
    activeCount: fellowshipTreasurySpends.active || 0,
    pathname: "/fellowship/treasury/spends",
    hideItemsOnMenu: true,
    items: [
      {
        value: "fellowship-treasury-spends",
        name: Names.treasurySpends,
        pathname: "/fellowship/treasury/spends",
        extraMatchNavMenuActivePathnames: [
          "/fellowship/treasury/spends",
          "/fellowship/treasury/spends/[id]",
        ],
        activeCount: fellowshipTreasurySpends.active || 0,
      },
    ],
  };
}

function getFellowshipApplicationsMenu(overviewSummary) {
  if (!isCollectivesChain(process.env.NEXT_PUBLIC_CHAIN)) {
    return null;
  }

  const fellowshipApplications = overviewSummary?.fellowshipApplications || {};

  return {
    value: "fellowship-applications",
    name: Names.applications,
    pathname: "/fellowship/applications",
    extraMatchNavMenuActivePathnames: [
      "/fellowship/applications",
      "/fellowship/applications/[id]",
    ],
    activeCount: fellowshipApplications.active || 0,
  };
}

export function getFellowshipMenu(overviewSummary, currentTrackId) {
  const fellowshipTracks = overviewSummary?.fellowshipReferendaTracks || [];
  const totalActiveCount =
    overviewSummary?.fellowshipReferenda?.active ??
    sumBy(fellowshipTracks, (t) => t.activeCount || 0);

  const menu = {
    name: Names.fellowship,
    activeCount: totalActiveCount,
    icon: <MenuFellowship />,
    pathname: "/fellowship",
    items: [
      getNonCoreFellowshipMembersMenu(),
      getFellowshipMembersMenu(),
      getFellowshipReferendaMenu(
        fellowshipTracks,
        currentTrackId,
        totalActiveCount,
      ),
      getFellowshipEvidencesMenu(overviewSummary),
      getFellowshipFeedsMenu(),
      getFellowshipSalaryMenu(),
      getFellowshipTreasuryMenu(overviewSummary),
      getFellowshipApplicationsMenu(overviewSummary),
      getFellowshipStatisticsMenu(),
      getFellowshipManifestoMenu(),
    ].filter(Boolean),
  };

  return menu;
}
