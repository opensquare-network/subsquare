import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { fetchDetailComments } from "next-common/services/detail/comments";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import { EmptyList } from "next-common/utils/constants";
import { isNumericId } from "next-common/utils/routeParams";
import { fetchOpenGovTracksProps } from "./tracks";

export function getPostDetailServerSideProps(
  { apiPath, validateId = isNumericId, normalizePost },
  fetchExtraProps = fetchOpenGovTracksProps,
  pendingProps,
) {
  return withCommonProps(
    async (context) => {
      const { id } = context.query;
      const { result: detail } = await backendApi.fetch(`${apiPath}/${id}`);
      if (!detail) {
        return getNullDetailProps(id, pendingProps);
      }

      const [comments, extraProps] = await Promise.all([
        fetchDetailComments(`${apiPath}/${detail._id}/comments`, context),
        fetchExtraProps(detail, context),
      ]);
      return {
        props: {
          detail: normalizePost ? normalizePost(detail) : detail,
          comments: comments ?? EmptyList,
          ...extraProps,
        },
      };
    },
    { validateParams: { id: validateId } },
  );
}
