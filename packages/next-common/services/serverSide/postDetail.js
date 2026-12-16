import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { fetchDetailComments } from "next-common/services/detail/comments";
import { readDetailResponse } from "next-common/services/detail/response";
import { EmptyList } from "next-common/utils/constants";
import { isNumericId } from "next-common/utils/routeParams";
import { fetchOpenGovTracksProps } from "./tracks";

export async function loadPostDetail(
  context,
  { apiPath, normalizePost },
  fetchExtraProps,
  pendingProps,
) {
  const { id } = context.query;
  const post = readDetailResponse(await backendApi.fetch(`${apiPath}/${id}`));
  const { detail } = post;
  if (!detail) {
    return { props: { id, comments: EmptyList, ...pendingProps, ...post } };
  }

  const [comments, extraProps] = await Promise.all([
    fetchDetailComments(`${apiPath}/${detail._id}/comments`, context),
    fetchExtraProps(detail, context),
  ]);
  return {
    props: {
      detail: normalizePost ? normalizePost(detail) : detail,
      comments,
      ...extraProps,
    },
  };
}

export function getPostDetailServerSideProps(
  config,
  fetchExtraProps = fetchOpenGovTracksProps,
  pendingProps,
) {
  return withCommonProps(
    (context) => loadPostDetail(context, config, fetchExtraProps, pendingProps),
    { validateParams: { id: config.validateId ?? isNumericId } },
  );
}
