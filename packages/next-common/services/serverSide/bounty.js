import {
  gov2TracksApi,
  treasuryBountiesAppendantApi,
} from "next-common/services/url";
import { getPostDetailServerSideProps } from "./postDetail";
import { fetchOpenGovTracksProps } from "./tracks";
import { EmptyList } from "next-common/utils/constants";
import { getBountyDetailConfig } from "next-common/utils/treasury/bounty/detailConfig";
import { compactBountyStatistics } from "next-common/utils/treasury/bounty/statistics";
import compactTrackDetails from "next-common/utils/gov2/compactTrackDetails";
import { pick } from "lodash-es";

// The preview needs display fields and the inputs to getChildBountyIndex.
// Full posts, timelines and linked discussions belong on the child pages.
function childPreview(list) {
  if (!Array.isArray(list?.items)) return EmptyList;
  return {
    ...list,
    items: list.items.map((item) =>
      pick(item, [
        "_id",
        "index",
        "parentBountyId",
        "title",
        "indexer.blockHeight",
        "indexerBlockHeight",
        "hasSameParentAndIndex",
        "onchainData.hasSameParentAndIndex",
        "onchainData.value",
        "onchainData.assetKind",
        "onchainData.state.state",
      ]),
    ),
  };
}

export function getBountyServerSideProps(pallet) {
  const { apiPath, childPath, hasAppendants } = getBountyDetailConfig(pallet);
  return getPostDetailServerSideProps(
    { apiPath },
    {
      pendingProps: { childBounties: EmptyList },
      async fetchRouteProps({ id, read }) {
        const path = `${apiPath}/${id}`;
        const [
          navigation,
          { result: childBounties },
          { result: tracksDetail },
          { result: statistics },
          appendants,
        ] = await Promise.all([
          fetchOpenGovTracksProps({ read }),
          read(`${path}/${childPath}`, { pageSize: 5 }),
          read(gov2TracksApi),
          read(`${path}/statistics`),
          hasAppendants ? read(treasuryBountiesAppendantApi(id)) : null,
        ]);

        return {
          ...navigation,
          childBounties: childPreview(childBounties),
          tracksDetail: compactTrackDetails(tracksDetail),
          statistics: compactBountyStatistics(statistics),
          ...(hasAppendants && { appendants: appendants?.result ?? [] }),
        };
      },
    },
  );
}
