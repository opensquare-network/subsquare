import { detailPageCategory } from "next-common/utils/consts/business/category";

const motionDetailTypes = new Set([
  detailPageCategory.COUNCIL_MOTION,
  detailPageCategory.FINANCIAL_MOTION,
  detailPageCategory.TECH_COMM_MOTION,
  detailPageCategory.ALLIANCE_MOTION,
  detailPageCategory.COMMUNITY_MOTION,
]);

const referendumDetailTypes = new Set([
  detailPageCategory.GOV2_REFERENDUM,
  detailPageCategory.FELLOWSHIP_REFERENDUM,
  detailPageCategory.AMBASSADOR_REFERENDUM,
]);

export default function toApiType(type) {
  if (motionDetailTypes.has(type)) {
    throw new Error("Motion API path must be provided by post resource");
  }

  if (referendumDetailTypes.has(type)) {
    throw new Error("Referendum API path must be provided by post resource");
  }

  if (
    type === detailPageCategory.TREASURY_PROPOSAL ||
    type === detailPageCategory.COMMUNITY_TREASURY_PROPOSAL
  ) {
    throw new Error(
      "Treasury proposal API path must be provided by post resource",
    );
  }

  if (type === detailPageCategory.DEMOCRACY_REFERENDUM) {
    return "democracy/referendums";
  }
  if (
    type === detailPageCategory.DEMOCRACY_PROPOSAL ||
    type === detailPageCategory.DEMOCRACY_EXTERNAL
  ) {
    throw new Error(
      "Democracy proposal API path must be provided by post resource",
    );
  }

  if (
    type === detailPageCategory.TREASURY_BOUNTY ||
    type === detailPageCategory.MULTI_ASSET_BOUNTY ||
    type === detailPageCategory.TREASURY_CHILD_BOUNTY ||
    type === detailPageCategory.MULTI_ASSET_CHILD_BOUNTY
  ) {
    throw new Error("Bounty API path must be provided by post resource");
  }

  if (
    type === detailPageCategory.TREASURY_SPEND ||
    type === detailPageCategory.FELLOWSHIP_TREASURY_SPEND
  ) {
    throw new Error(
      "Treasury spend API path must be provided by post resource",
    );
  }

  if (type === detailPageCategory.TREASURY_TIP) {
    throw new Error("Treasury tip API path must be provided by post resource");
  }

  if (type === detailPageCategory.PA_POST) {
    return "polkassembly-discussions";
  }

  if (type === detailPageCategory.ALLIANCE_ANNOUNCEMENT) {
    return "alliance/announcements";
  }

  return type;
}
