import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { fetchDetailComments } from "next-common/services/detail/comments";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import { EmptyList } from "next-common/utils/constants";
import { isNumericId } from "next-common/utils/routeParams";
import { getTreasuryProposalDetailConfig } from "next-common/utils/treasury/proposal/detailConfig";
import { fetchOpenGovTracksProps } from "./tracks";

export function getTreasuryProposalServerSideProps(
  pallet,
  fetchExtraProps = fetchOpenGovTracksProps,
) {
  const { apiPath } = getTreasuryProposalDetailConfig(pallet);
  return withCommonProps(
    async (context) => {
      const { id } = context.query;
      const { result: detail } = await backendApi.fetch(`${apiPath}/${id}`);
      if (!detail) {
        return getNullDetailProps(id);
      }

      const [comments, extraProps] = await Promise.all([
        fetchDetailComments(`${apiPath}/${detail._id}/comments`, context),
        fetchExtraProps(),
      ]);
      return {
        props: { detail, comments: comments ?? EmptyList, ...extraProps },
      };
    },
    { validateParams: { id: isNumericId } },
  );
}
