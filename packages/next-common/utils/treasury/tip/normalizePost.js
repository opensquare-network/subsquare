import { isPolkadotAddress } from "next-common/utils/viewfuncs/isPolkadotAddress";

// Some historical tips include non-address entries in the author list.
export default function normalizeTipPost(post) {
  if (!post || post.authors == null) return post;
  if (!Array.isArray(post.authors)) return { ...post, authors: [] };
  const authors = post.authors.filter(isPolkadotAddress);
  if (authors.length === post.authors.length) return post;
  return { ...post, authors };
}
