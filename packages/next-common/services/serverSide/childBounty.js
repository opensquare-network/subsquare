import { backendApi } from "next-common/services/nextApi";
import { getChildBountyDetailConfig } from "next-common/utils/treasury/childBounty/detailConfig";
import { isChildBountyId } from "next-common/utils/viewfuncs/treasury/childBounty";
import { getPostDetailServerSideProps } from "./postDetail";

export function getChildBountyServerSideProps(pallet) {
  const { apiPath, parent, loadParent } = getChildBountyDetailConfig(pallet);
  return getPostDetailServerSideProps(
    { apiPath, validateId: isChildBountyId },
    {
      async fetchPostProps(detail) {
        if (!loadParent) return {};
        // A standalone index or MongoDB ID does not identify the parent.
        const parentId =
          detail.parentBountyId ?? detail.onchainData?.parentBountyId;
        if (parentId == null) return { parentBounty: null };
        const { result } = await backendApi.fetch(
          `${parent.apiPath}/${parentId}`,
        );
        return { parentBounty: result ?? null };
      },
    },
  );
}
