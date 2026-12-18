import OffChainDetail from "next-common/components/detail/common/offChainDetail";
import SimaDiscussionActionsProvider from "next-common/sima/components/post/context/actionsProvider";
import SimaArticleContent from "next-common/sima/components/post/detailItem/articleContent";

export default function SimaDiscussion() {
  return (
    <OffChainDetail ActionsProvider={SimaDiscussionActionsProvider}>
      {() => <SimaArticleContent className="mt-6" />}
    </OffChainDetail>
  );
}
