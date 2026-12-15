export const getShare2SNStext = (post, _type, resourceShare) => {
  const chain = process.env.NEXT_PUBLIC_CHAIN;

  let category = "";
  if (resourceShare) {
    const { label, index } = resourceShare;
    category = index == null ? `${label}:` : `${label} #${index}:`;
  }

  return `[${chain}] ${category}${post.title ?? ""}`;
};
