import { backendApi } from "next-common/services/nextApi";
import { getChildBountyDetailConfig } from "next-common/utils/treasury/childBounty/detailConfig";
import { isChildBountyId } from "next-common/utils/viewfuncs/treasury/childBounty";
import { getPostDetailServerSideProps } from "./postDetail";
import { fetchOpenGovTracksProps } from "./tracks";

export function getChildBountyServerSideProps(pallet) {
  const { apiPath, parent, loadParent } = getChildBountyDetailConfig(pallet);
  return getPostDetailServerSideProps(
    { apiPath, validateId: isChildBountyId },
    async (detail) => {
      // A standalone index or MongoDB ID does not identify the parent.
      const parentId =
        detail.parentBountyId ?? detail.onchainData?.parentBountyId;
      const [tracksProps, parentBounty] = await Promise.all([
        fetchOpenGovTracksProps(),
        loadParent && parentId != null
          ? backendApi.fetch(`${parent.apiPath}/${parentId}`)
          : null,
      ]);
      return {
        ...(loadParent && { parentBounty: parentBounty?.result ?? null }),
        ...tracksProps,
      };
    },
  );
}
