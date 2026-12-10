import { detailPageCategory } from "next-common/utils/consts/business/category";

export default function toApiType(type) {
  if (type === detailPageCategory.GOV2_REFERENDUM) {
    return "gov2/referendums";
  } else if (type === detailPageCategory.FELLOWSHIP_REFERENDUM) {
    return "fellowship/referenda";
  } else if (type === detailPageCategory.AMBASSADOR_REFERENDUM) {
    return "ambassador/referenda";
  }

  if (type === detailPageCategory.DEMOCRACY_REFERENDUM) {
    return "democracy/referendums";
  }
  if (type === detailPageCategory.DEMOCRACY_PROPOSAL) {
    return "democracy/proposals";
  }
  if (type === detailPageCategory.DEMOCRACY_EXTERNAL) {
    return "democracy/externals";
  }

  if (type === detailPageCategory.TREASURY_BOUNTY) {
    return "treasury/bounties";
  } else if (type === detailPageCategory.TREASURY_CHILD_BOUNTY) {
    return "treasury/child-bounties";
  } else if (type === detailPageCategory.TREASURY_PROPOSAL) {
    return "treasury/proposals";
  } else if (type === detailPageCategory.TREASURY_TIP) {
    return "treasury/tips";
  } else if (type === detailPageCategory.TREASURY_SPEND) {
    return "treasury/spends";
  }

  if (type === detailPageCategory.COUNCIL_MOTION) {
    return "motions";
  }
  if (type === detailPageCategory.TECH_COMM_MOTION) {
    return "tech-comm/motions";
  }

  if (type === detailPageCategory.PA_POST) {
    return "polkassembly-discussions";
  }

  if (type === detailPageCategory.ALLIANCE_MOTION) {
    return "alliance/motions";
  }
  if (type === detailPageCategory.ALLIANCE_ANNOUNCEMENT) {
    return "alliance/announcements";
  }

  if (type === detailPageCategory.FINANCIAL_MOTION) {
    return "financial-motions";
  }

  return type;
}
