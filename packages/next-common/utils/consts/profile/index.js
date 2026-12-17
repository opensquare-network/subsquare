import { isCollectivesChain } from "../../chain";
import getChainSettings from "../settings";
import { allianceCategory } from "./categories/alliance";
import { collectivesCategory } from "./categories/collectives";
import { democracyCategory } from "./categories/democracy";
import { discussionCategory } from "./categories/discussion";
import { fellowshipCategory, openGovCategory } from "./categories/gov2";
import { treasuryCategory } from "./categories/treasury";

export function getProfileCategories(chain) {
  const categories = [];

  const settings = getChainSettings(chain);
  const {
    modules: {
      referenda: hasReferenda,
      fellowship: hasFellowship,
      treasury: hasTreasury,
      democracy: hasDemocracy,
    },
  } = settings;

  if (hasReferenda) {
    categories.push(openGovCategory);
  }

  if (hasFellowship) {
    categories.push(fellowshipCategory);
  }

  if (hasDemocracy) {
    categories.push(democracyCategory);
  }

  if (hasTreasury) {
    categories.push(treasuryCategory);
  }

  if (hasDemocracy) {
    categories.push(collectivesCategory);
  }

  if (isCollectivesChain(chain)) {
    categories.push(allianceCategory);
  }

  categories.push(discussionCategory);

  const isExcluded = (item) => !!item?.excludeChains?.includes?.(chain);

  return categories
    .filter((category) => !isExcluded(category))
    .map((category) => ({
      ...category,
      ...(category.children
        ? { children: category.children.filter((child) => !isExcluded(child)) }
        : {}),
    }));
}
