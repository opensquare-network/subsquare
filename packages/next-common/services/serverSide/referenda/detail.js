import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { fetchDetailComments } from "next-common/services/detail/comments";
import {
  ambassadorParamsApi,
  fellowshipParamsApi,
  gov2ReferendumsVoteStatsApi,
  gov2TracksApi,
  gov2ReferendaAppendantApi,
} from "next-common/services/url";
import { EmptyList } from "next-common/utils/constants";
import { getReferendumDetailConfig } from "next-common/utils/referendum/detailConfig";
import pallets from "next-common/utils/referendum/pallets";
import { isNumericId } from "next-common/utils/routeParams";
import { getPostDetailServerSideProps, loadPostDetail } from "../postDetail";
import compactTrackDetails from "next-common/utils/gov2/compactTrackDetails";
import { fetchOpenGovTracksProps } from "../tracks";

export const getOpenGovReferendumServerSideProps = getPostDetailServerSideProps(
  getReferendumDetailConfig(pallets.openGov),
  {
    async fetchRouteProps({ id, read }) {
      const [votes, tracks, appendants, navigation] = await Promise.all([
        read(gov2ReferendumsVoteStatsApi(id)),
        read(gov2TracksApi),
        read(gov2ReferendaAppendantApi(id)),
        fetchOpenGovTracksProps({ read }),
      ]);
      return {
        voteStats: votes.result ?? {},
        tracksDetail: compactTrackDetails(tracks.result),
        appendants: appendants.result ?? [],
        ...navigation,
      };
    },
    pendingProps: { voteStats: {} },
  },
);

async function getEvidenceProps(detail, context) {
  const membership = detail.onchainData?.memberships?.[0];
  const cid = membership?.evidence?.cid;
  if (!membership?.who || !cid) {
    return { evidence: null, evidenceComments: EmptyList };
  }
  const path = `fellowship/members/${membership.who}/evidences/${cid}`;
  const [evidence, comments] = await Promise.all([
    backendApi.fetch(path),
    fetchDetailComments(`${path}/comments`, context),
  ]);
  return {
    evidence: evidence.result ?? null,
    evidenceComments: comments,
  };
}

export const getFellowshipReferendumServerSideProps =
  getPostDetailServerSideProps(getReferendumDetailConfig(pallets.fellowship), {
    async fetchRouteProps({ read }) {
      const [navigation, params] = await Promise.all([
        fetchOpenGovTracksProps({ read }),
        read(fellowshipParamsApi),
      ]);
      return {
        ...navigation,
        fellowshipParams: params.result ?? {},
      };
    },
    fetchPostProps: getEvidenceProps,
  });

async function getAmbassadorParams({ read }) {
  const { result } = await read(ambassadorParamsApi);
  return { ambassadorParams: result ?? {} };
}

// Ambassador navigation is also rendered for missing referenda.
export const getAmbassadorReferendumServerSideProps = withCommonProps(
  async (context) => {
    const [{ props }, navigation] = await Promise.all([
      loadPostDetail(context, getReferendumDetailConfig(pallets.ambassador), {
        fetchRouteProps: getAmbassadorParams,
      }),
      fetchOpenGovTracksProps(),
    ]);
    return { props: { ...props, ...navigation } };
  },
  { validateParams: { id: isNumericId } },
);
