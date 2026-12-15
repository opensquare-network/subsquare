import { detailPageCategory } from "../consts/business/category";

export const getShare2SNStext = (post, type, resourceShare) => {
  const chain = process.env.NEXT_PUBLIC_CHAIN;

  let category = "";
  if (resourceShare) {
    const { label, index } = resourceShare;
    category = index == null ? `${label}:` : `${label} #${index}:`;
  } else if (detailPageCategory.DEMOCRACY_REFERENDUM === type) {
    category = `Referendum #${post.referendumIndex}:`;
  } else if (detailPageCategory.ALLIANCE_ANNOUNCEMENT === type) {
    category = `Alliance announcement #${post.cid}:`;
  }

  return `[${chain}] ${category}${post.title ?? ""}`;
};
