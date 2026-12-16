import { backendApi } from "next-common/services/nextApi";
import { getPostVotesAndMine } from "next-common/services/detail/postVotes";
import { discussionConfig } from "next-common/utils/discussion/detailConfig";
import { getOffChainPostServerSideProps } from "./offChainPostDetail";

export const getDiscussionServerSideProps = getOffChainPostServerSideProps(
  discussionConfig,
  {
    fetchPostProps: getPostVotesAndMine,
  },
);

export const getKintsugiDiscussionServerSideProps =
  getOffChainPostServerSideProps(discussionConfig, {
    fetchPostProps: getPostVotesAndMine,
    async fetchNavigation() {
      const { result: summary } = await backendApi.fetch("overview/summary");
      return { chain: process.env.CHAIN, summary: summary ?? {} };
    },
  });
