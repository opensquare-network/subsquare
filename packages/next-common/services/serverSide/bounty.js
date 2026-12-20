import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import {
  gov2TracksApi,
  treasuryBountiesAppendantApi,
} from "next-common/services/url";
import { loadPostDetail } from "./postDetail";
import { EmptyList } from "next-common/utils/constants";
import { isNumericId } from "next-common/utils/routeParams";
import { getBountyDetailConfig } from "next-common/utils/treasury/bounty/detailConfig";
import { compactBountyStatistics } from "next-common/utils/treasury/bounty/statistics";
import compactTrackDetails from "next-common/utils/gov2/compactTrackDetails";
import { pick } from "lodash-es";
import { fetchOpenGovTracksProps } from "./tracks";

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
  return withCommonProps(
    async (context) => {
      const { id } = context.query;
      const path = `${apiPath}/${id}`;
      const [
        { props },
        { result: childBounties },
        { result: tracksDetail },
        { result: statistics },
        appendants,
      ] = await Promise.all([
        loadPostDetail(context, { apiPath }, fetchOpenGovTracksProps, {
          childBounties: EmptyList,
        }),
        backendApi.fetch(`${path}/${childPath}`, { pageSize: 5 }),
        backendApi.fetch(gov2TracksApi),
        backendApi.fetch(`${path}/statistics`),
        hasAppendants
          ? backendApi.fetch(treasuryBountiesAppendantApi(id))
          : null,
      ]);

      if (!props.detail) return { props };
      return {
        props: {
          ...props,
          childBounties: childPreview(childBounties),
          tracksDetail: compactTrackDetails(tracksDetail),
          statistics: compactBountyStatistics(statistics),
          ...(hasAppendants && { appendants: appendants?.result ?? [] }),
        },
      };
    },
    { validateParams: { id: isNumericId } },
  );
}
