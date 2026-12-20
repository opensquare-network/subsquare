import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { fetchDetailComments } from "next-common/services/detail/comments";
import { readDetailResponse } from "next-common/services/detail/response";
import { EmptyList } from "next-common/utils/constants";
import { isNumericId } from "next-common/utils/routeParams";
import { fetchOpenGovTracksProps } from "./tracks";
import { prepareRouteProps } from "./routeProps";

export async function loadPostDetail(
  context,
  { apiPath, normalizePost },
  {
    fetchRouteProps = fetchOpenGovTracksProps,
    fetchPostProps,
    pendingProps,
  } = {},
) {
  const { id } = context.query;
  const response = backendApi.fetch(`${apiPath}/${id}`);
  const route = prepareRouteProps(context, fetchRouteProps);
  try {
    const post = readDetailResponse(await response);
    const { detail } = post;
    if (!detail) {
      return { props: { id, comments: EmptyList, ...pendingProps, ...post } };
    }

    const [comments, routeProps, postProps] = await Promise.all([
      fetchDetailComments(`${apiPath}/${detail._id}/comments`, context),
      route.get(),
      fetchPostProps?.(detail, context),
    ]);
    return {
      props: {
        detail: normalizePost ? normalizePost(detail) : detail,
        comments,
        ...routeProps,
        ...postProps,
      },
    };
  } finally {
    route.cancel();
  }
}

export function getPostDetailServerSideProps(config, loaders) {
  return withCommonProps(
    (context) => loadPostDetail(context, config, loaders),
    { validateParams: { id: config.validateId ?? isNumericId } },
  );
}
