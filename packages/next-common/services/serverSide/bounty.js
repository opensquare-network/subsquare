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
import { fetchOpenGovTracksProps } from "./tracks";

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
          childBounties: childBounties ?? EmptyList,
          tracksDetail: tracksDetail ?? null,
          statistics: statistics ?? null,
          ...(hasAppendants && { appendants: appendants?.result ?? [] }),
        },
      };
    },
    { validateParams: { id: isNumericId } },
  );
}
