import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { fetchDetailComments } from "next-common/services/detail/comments";
import { EmptyList } from "next-common/utils/constants";
import { fetchOpenGovTracksProps } from "./tracks";

// Off-chain pages need navigation data even when the requested post is missing.
export function getOffChainPostServerSideProps(
  { apiPath, validateId },
  { fetchNavigation = fetchOpenGovTracksProps, fetchPostProps } = {},
) {
  async function loadPost(context) {
    const { result: detail } = await backendApi.fetch(
      `${apiPath}/${context.query.id}`,
    );
    const [comments, extra] = await Promise.all([
      detail?._id
        ? fetchDetailComments(`${apiPath}/${detail._id}/comments`, context)
        : null,
      fetchPostProps?.(detail, context),
    ]);
    return {
      detail: detail ?? null,
      comments: comments ?? EmptyList,
      ...extra,
    };
  }

  return withCommonProps(
    async (context) => {
      const [post, navigation] = await Promise.all([
        loadPost(context),
        fetchNavigation(),
      ]);
      return { props: { ...post, ...navigation } };
    },
    { validateParams: { id: validateId } },
  );
}
