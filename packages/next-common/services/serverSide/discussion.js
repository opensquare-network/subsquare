import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import {
  fetchDetailComments,
  getPostVotesAndMine,
} from "next-common/services/detail";
import { EmptyList } from "next-common/utils/constants";
import { discussionConfig } from "next-common/utils/discussion/detailConfig";
import { fetchOpenGovTracksProps } from "./tracks";

const { apiPath, validateId } = discussionConfig;

async function loadPost(context) {
  const { result: detail } = await backendApi.fetch(
    `${apiPath}/${context.query.id}`,
  );
  const [comments, poll] = await Promise.all([
    detail?._id
      ? fetchDetailComments(`${apiPath}/${detail._id}/comments`, context)
      : null,
    getPostVotesAndMine(detail, context),
  ]);
  return { detail: detail ?? null, comments: comments ?? EmptyList, ...poll };
}

function discussionLoader(fetchExtras) {
  return withCommonProps(
    async (context) => {
      // The discussion layout needs navigation data even for a missing post.
      const [post, extras] = await Promise.all([
        loadPost(context),
        fetchExtras(),
      ]);
      return { props: { ...post, ...extras } };
    },
    { validateParams: { id: validateId } },
  );
}

export const getDiscussionServerSideProps = discussionLoader(
  fetchOpenGovTracksProps,
);
export const getKintsugiDiscussionServerSideProps = discussionLoader(
  async () => {
    const { result: summary } = await backendApi.fetch("overview/summary");
    return { chain: process.env.CHAIN, summary: summary ?? {} };
  },
);
