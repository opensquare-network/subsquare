import { getPostVotesAndMine } from "next-common/services/detail/postVotes";
import { discussionConfig } from "next-common/utils/discussion/detailConfig";
import { getOffChainPostServerSideProps } from "./offChainPostDetail";

export const getDiscussionServerSideProps = getOffChainPostServerSideProps(
  discussionConfig,
  getPostVotesAndMine,
);
