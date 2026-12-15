import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import {
  gov2TracksApi,
  treasuryBountiesAppendantApi,
} from "next-common/services/url";
import { fetchDetailComments } from "next-common/services/detail/comments";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import { EmptyList } from "next-common/utils/constants";
import { isNumericId } from "next-common/utils/routeParams";
import { getBountyDetailConfig } from "next-common/utils/treasury/bounty/detailConfig";
import { fetchOpenGovTracksProps } from "./tracks";

export function getBountyServerSideProps(pallet) {
  const { apiPath, childPath, hasAppendants } = getBountyDetailConfig(pallet);
  return withCommonProps(
    async (context) => {
      const { id } = context.query;
      const path = `${apiPath}/${id}`;
      const [
        { result: detail },
        { result: childBounties },
        { result: tracksDetail },
        { result: statistics },
        appendants,
      ] = await Promise.all([
        backendApi.fetch(path),
        backendApi.fetch(`${path}/${childPath}`, { pageSize: 5 }),
        backendApi.fetch(gov2TracksApi),
        backendApi.fetch(`${path}/statistics`),
        hasAppendants
          ? backendApi.fetch(treasuryBountiesAppendantApi(id))
          : null,
      ]);

      if (!detail) {
        return getNullDetailProps(id, { childBounties: EmptyList });
      }

      const [comments, tracksProps] = await Promise.all([
        fetchDetailComments(`${apiPath}/${detail._id}/comments`, context),
        fetchOpenGovTracksProps(),
      ]);
      return {
        props: {
          detail,
          childBounties: childBounties ?? EmptyList,
          comments: comments ?? EmptyList,
          tracksDetail: tracksDetail ?? null,
          statistics: statistics ?? null,
          ...(hasAppendants && { appendants: appendants?.result ?? [] }),
          ...tracksProps,
        },
      };
    },
    { validateParams: { id: isNumericId } },
  );
}
