import EvidencePage from "next-common/components/pages/fellowship/member/evidence";
import { withCommonProps } from "next-common/lib";
import { isAddressId, isEvidenceId } from "next-common/utils/routeParams";
import { fetchDetailComments } from "next-common/services/detail";
import { backendApi } from "next-common/services/nextApi";
import { readDetailResponse } from "next-common/services/detail/response";

export default EvidencePage;

export const getServerSideProps = withCommonProps(
  async (context) => {
    const { evidenceId, id: who } = context.params;
    const path = `fellowship/members/${who}/evidences/${evidenceId}`;
    const post = readDetailResponse(await backendApi.fetch(path));
    if (!post.detail) {
      return { props: { ...post, who, comments: null, summary: {} } };
    }

    const [comments, { result: summary }] = await Promise.all([
      fetchDetailComments(`${path}/comments`, context),
      backendApi.fetch("overview/summary"),
    ]);
    return { props: { ...post, who, comments, summary: summary ?? {} } };
  },
  // The member is addressed by its address, the evidence by its cid,
  // `<blockHeight>-<eventIndex>`, or block height.
  { validateParams: { id: isAddressId, evidenceId: isEvidenceId } },
);
