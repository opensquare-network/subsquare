import { backendApi } from "next-common/services/nextApi";
import {
  getChildBountyDetailId,
  getChildBountyIndex,
} from "next-common/utils/viewfuncs/treasury/childBounty";

export async function fetchBountyPayouts(
  childPath,
  parentBountyId,
  payouts,
  signal,
) {
  if (!payouts.length) return [];
  const path = `treasury/${childPath}`;
  const ids = payouts.map(({ index, blockHeight }) =>
    getChildBountyDetailId({
      parentBountyId,
      index,
      indexerBlockHeight: blockHeight,
    }),
  );
  const query = new URLSearchParams({ simple: "true" });
  for (const id of new Set(ids)) query.append("ids", id);
  const { result } = await backendApi.fetch(`${path}?${query}`, {}, { signal });
  if (!Array.isArray(result)) return null;

  // A reused index can have different titles and payouts at different heights.
  const posts = new Map(
    result.map((item) => [getChildBountyDetailId(item), item]),
  );
  return payouts.map((payout, i) => {
    const item = posts.get(ids[i]);
    return {
      ...payout,
      title: item?.title ?? "--",
      detailLink: `/${path}/${item ? getChildBountyIndex(item) : ids[i]}`,
    };
  });
}
