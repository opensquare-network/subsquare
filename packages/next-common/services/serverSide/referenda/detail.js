import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { fetchDetailComments } from "next-common/services/detail/comments";
import {
  ambassadorParamsApi,
  fellowshipParamsApi,
  fellowshipTracksApi,
  gov2ReferendumsVoteStatsApi,
  gov2TracksApi,
  gov2ReferendaAppendantApi,
} from "next-common/services/url";
import { EmptyList } from "next-common/utils/constants";
import { getReferendumDetailConfig } from "next-common/utils/referendum/detailConfig";
import pallets from "next-common/utils/referendum/pallets";
import { isNumericId } from "next-common/utils/routeParams";
import { getPostDetailServerSideProps, loadPostDetail } from "../postDetail";
import { fetchOpenGovTracksProps } from "../tracks";

export const getOpenGovReferendumServerSideProps = getPostDetailServerSideProps(
  getReferendumDetailConfig(pallets.openGov),
  async (_, { query: { id } }) => {
    const [votes, tracks, appendants, navigation] = await Promise.all([
      backendApi.fetch(gov2ReferendumsVoteStatsApi(id)),
      backendApi.fetch(gov2TracksApi),
      backendApi.fetch(gov2ReferendaAppendantApi(id)),
      fetchOpenGovTracksProps(),
    ]);
    return {
      voteStats: votes.result ?? {},
      tracksDetail: tracks.result ?? null,
      appendants: appendants.result ?? [],
      ...navigation,
    };
  },
  { voteStats: {} },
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
  getPostDetailServerSideProps(
    getReferendumDetailConfig(pallets.fellowship),
    async (detail, context) => {
      const [navigation, params, tracks, evidence] = await Promise.all([
        fetchOpenGovTracksProps(),
        backendApi.fetch(fellowshipParamsApi),
        backendApi.fetch(fellowshipTracksApi),
        getEvidenceProps(detail, context),
      ]);
      return {
        ...navigation,
        ...evidence,
        fellowshipParams: params.result ?? {},
        fellowshipTracksDetail: tracks.result ?? {},
      };
    },
  );

async function getAmbassadorParams() {
  const { result } = await backendApi.fetch(ambassadorParamsApi);
  return { ambassadorParams: result ?? {} };
}

// Ambassador navigation is also rendered for missing referenda.
export const getAmbassadorReferendumServerSideProps = withCommonProps(
  async (context) => {
    const [{ props }, navigation] = await Promise.all([
      loadPostDetail(
        context,
        getReferendumDetailConfig(pallets.ambassador),
        getAmbassadorParams,
      ),
      fetchOpenGovTracksProps(),
    ]);
    return { props: { ...props, ...navigation } };
  },
  { validateParams: { id: isNumericId } },
);
