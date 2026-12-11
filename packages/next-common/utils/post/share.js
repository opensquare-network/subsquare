import { detailPageCategory } from "../consts/business/category";

export const getShare2SNStext = (post, type, motionShareLabel) => {
  const chain = process.env.NEXT_PUBLIC_CHAIN;

  let category = "";
  if (motionShareLabel) {
    category = `${motionShareLabel} #${post.motionIndex}:`;
  } else if (detailPageCategory.DEMOCRACY_PROPOSAL === type) {
    category = `Public proposal #${post.proposalIndex}:`;
  } else if (detailPageCategory.DEMOCRACY_REFERENDUM === type) {
    category = `Referendum #${post.referendumIndex}:`;
  } else if (detailPageCategory.DEMOCRACY_EXTERNAL === type) {
    category = "External proposal:";
  } else if (detailPageCategory.TREASURY_PROPOSAL === type) {
    category = `Treasury proposal #${post.proposalIndex}:`;
  } else if (detailPageCategory.TREASURY_BOUNTY === type) {
    category = `Bounty #${post.bountyIndex}:`;
  } else if (detailPageCategory.TREASURY_CHILD_BOUNTY === type) {
    category = `Child bounty #${post.index}:`;
  } else if (detailPageCategory.TREASURY_TIP === type) {
    category = `Tip #${post.index}:`;
  } else if (detailPageCategory.ALLIANCE_ANNOUNCEMENT === type) {
    category = `Alliance announcement #${post.cid}:`;
  }

  return `[${chain}] ${category}${post.title ?? ""}`;
};
