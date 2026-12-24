import Chains from "../../chains";
import normalizeTechCommMotionListItem from "../../../viewfuncs/collective/normalizeTechCommMotionListItem";
import normalizeCouncilMotionListItem from "../../../viewfuncs/collective/normalizeCouncilMotionListItem";

export const collectivesCategory = {
  id: "collectives",
  name: "Collective",
  children: [
    {
      id: "councilMotions",
      name: "Council Motions",
      categoryName: "Council motions",
      routePath: "council/motions",
      apiPath: "council-motions",
      formatter: normalizeCouncilMotionListItem,
    },
    {
      id: "techCommProposals",
      name: "Tech. Comm. Proposals",
      categoryName: "Tech. Comm. proposals",
      routePath: "techcomm/proposals",
      apiPath: "techcomm-proposals",
      formatter: normalizeTechCommMotionListItem,
    },
  ],
  excludeChains: [Chains.collectives],
};
