import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { fetchDetailComments } from "next-common/services/detail/comments";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import { EmptyList } from "next-common/utils/constants";
import { getChildBountyDetailConfig } from "next-common/utils/treasury/childBounty/detailConfig";
import { isChildBountyId } from "next-common/utils/viewfuncs/treasury/childBounty";
import { fetchOpenGovTracksProps } from "./tracks";

export function getChildBountyServerSideProps(pallet) {
  const { apiPath, parent, loadParent } = getChildBountyDetailConfig(pallet);
  return withCommonProps(
    async (context) => {
      const { id } = context.query;
      const { result: detail } = await backendApi.fetch(`${apiPath}/${id}`);
      if (!detail) return getNullDetailProps(id);

      // A standalone index or MongoDB ID does not identify the parent.
      const parentId =
        detail.parentBountyId ?? detail.onchainData?.parentBountyId;
      const [comments, tracksProps, parentBounty] = await Promise.all([
        fetchDetailComments(`${apiPath}/${detail._id}/comments`, context),
        fetchOpenGovTracksProps(),
        loadParent && parentId != null
          ? backendApi.fetch(`${parent.apiPath}/${parentId}`)
          : null,
      ]);
      return {
        props: {
          detail,
          comments: comments ?? EmptyList,
          ...(loadParent && { parentBounty: parentBounty?.result ?? null }),
          ...tracksProps,
        },
      };
    },
    { validateParams: { id: isChildBountyId } },
  );
}
