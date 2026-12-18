import { backendApi } from "next-common/services/nextApi";
import { CHAIN } from "next-common/utils/constants";
import {
  getAllianceMenu,
  Names as allianceNames,
} from "next-common/utils/consts/menu/alliance";
import { Names as councilNames } from "next-common/utils/consts/menu/council";
import { Names as financialCouncilNames } from "next-common/utils/consts/menu/financialCouncil";
import { Names as tcNames } from "next-common/utils/consts/menu/tc";
import { getTreasuryMenu } from "next-common/utils/consts/menu/treasury";
import getChainSettings from "next-common/utils/consts/settings";
import { overviewApi } from "../url";
import { getDemocracyMenu } from "next-common/utils/consts/menu/democracy";
import { Names as communityCouncilNames } from "next-common/utils/consts/menu/communityCouncil";
import { Names as communityTreasuryNames } from "next-common/utils/consts/menu/communityTreasury";
import { isCollectivesChain, isShibuyaChain } from "next-common/utils/chain";

export const recentProposalFetchParams = {
  pageSize: 10,
  simple: true,
};

async function fetchList(url) {
  const resp = await backendApi.fetch(url, recentProposalFetchParams);
  return resp?.result || {};
}

async function fetchTab(value, url) {
  return { [value]: await fetchList(url) };
}

async function fetchFirstActiveTab(summaryPromise, getMenu, urls) {
  const menu = getMenu(await summaryPromise);
  const tab = menu.items.find((item) => item.activeCount);
  if (tab && urls[tab.value]) {
    return fetchTab(tab.value, urls[tab.value]);
  }
}

async function resolveSections(requests) {
  const entries = await Promise.all(
    Object.entries(requests).map(async ([key, request]) => [
      key,
      await request,
    ]),
  );
  // Keep menu order and omit sections without a selected tab from Next.js props.
  return Object.fromEntries(entries.filter(([, data]) => data !== undefined));
}

export function fetchRecentProposalsProps(summaryPromise) {
  const { modules, integrations } = getChainSettings(CHAIN);
  const requests = {};

  if (modules.discussions) {
    const discussions = { subsquare: fetchList(overviewApi.discussions) };
    if (integrations?.polkassembly?.discussions) {
      discussions.polkassembly = fetchList(overviewApi.polkassemblyDiscussions);
    }
    requests.discussions = resolveSections(discussions);
  }
  if (modules.referenda) {
    requests.referenda = fetchList(overviewApi.referenda);
  }
  if (modules.fellowship) {
    requests.fellowship = fetchList(overviewApi.fellowship);
  }

  // Only menus that select their initial tab by active count need the summary.
  if (modules.democracy) {
    requests.democracy = fetchFirstActiveTab(summaryPromise, getDemocracyMenu, {
      referenda: overviewApi.democracyReferenda,
      democracyProposals: overviewApi.democracyPublicProposals,
      democracyExternals: overviewApi.democracyExternalProposals,
    });
  }
  if (modules.treasury) {
    requests.treasury = fetchFirstActiveTab(summaryPromise, getTreasuryMenu, {
      proposals: overviewApi.treasuryProposals,
      spends: overviewApi.treasurySpends,
      bounties: overviewApi.treasuryBounties,
      "child-bounties": overviewApi.treasuryChildBounties,
      tips: overviewApi.treasuryTips,
    });
  }
  if (modules.council) {
    requests[councilNames.council] = fetchTab(
      "motions",
      overviewApi.councilMotions,
    );
  }
  if (modules.technicalCommittee) {
    requests[tcNames.techComm] = fetchTab(
      "techCommProposals",
      overviewApi.tcMotions,
    );
  }
  if (modules.financialCouncil) {
    requests[financialCouncilNames.financialCouncil] = fetchTab(
      "financialMotions",
      overviewApi.financialMotions,
    );
  }
  if (modules.alliance) {
    requests[allianceNames.alliance] = fetchFirstActiveTab(
      summaryPromise,
      getAllianceMenu,
      {
        allianceMotions: overviewApi.allianceMotions,
        allianceAnnouncements: overviewApi.allianceAnnouncements,
      },
    );
  }
  if (isShibuyaChain(CHAIN)) {
    if (modules.communityCouncil) {
      requests[communityCouncilNames.communityCouncil] = fetchTab(
        "communityMotions",
        overviewApi.communityMotions,
      );
    }
    if (modules.communityTreasury) {
      requests[communityTreasuryNames.communityTreasury] = fetchTab(
        "proposals",
        overviewApi.communityTreasuryProposals,
      );
    }
  }
  if (isCollectivesChain(CHAIN)) {
    requests.fellowshipTreasury = fetchTab(
      "spends",
      overviewApi.fellowshipTreasurySpends,
    );
  }

  return resolveSections(requests);
}
