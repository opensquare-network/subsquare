import Gov2Sidebar from "next-common/components/pages/components/gov2/sidebar";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import ReferendaDetail from "next-common/components/detail/referenda";
import { ArticleMenuProvider } from "next-common/components/articleMoreMenu/slot";
import ReferendaArticleMoreMenu from "next-common/components/articleMoreMenu/referendaArticleMoreMenu";
import { ReferendumInfoProvider } from "next-common/context/referenda/info";
import { clearVotes } from "next-common/store/reducers/referenda/votes";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";
import ReferendumDetailMultiTabs from "../tabs/referendumDetailMultiTabs";
import ReferendaAppendants from "next-common/components/appendants/referenda";
import { ReferendaAppendantsProvider } from "next-common/context/referendaAppendants";
import ThresholdCurvePopup from "next-common/components/gov2/referendum/curvePopup";
import { ReferendaContentWrapper } from "next-common/components/layout/DetailLayout/referendaDetailLayout";
import { usePost } from "next-common/context/post";
import useSubscribeReferendumDetail from "next-common/hooks/referendum/useSubscribeReferendumDetail";
import useSubActiveIssuance from "next-common/hooks/referenda/useSubActiveIssuance";
import { useWindowWidthContext } from "next-common/context/windowSize";
import { MD_SIZE } from "next-common/utils/responsive";

export function ReferendumContent() {
  const dispatch = useDispatch();
  const post = usePost();
  const width = useWindowWidthContext();
  const showMobileSidebar = width !== undefined && width < MD_SIZE;
  useSubscribeReferendumDetail(post?.referendumIndex);
  useSubActiveIssuance();

  useEffect(() => {
    return () => {
      dispatch(clearVotes());
    };
  }, [dispatch]);

  return (
    <ReferendumInfoProvider>
      <MaybeSimaContent>
        <ReferendaContentWrapper hasSidebar>
          <ContentWithComment>
            <ReferendaAppendantsProvider>
              <ArticleMenuProvider value={ReferendaArticleMoreMenu}>
                <ReferendaDetail />
              </ArticleMenuProvider>
              <ReferendaAppendants />
            </ReferendaAppendantsProvider>
            <ThresholdCurvePopup />
            {showMobileSidebar && (
              <div className="md:hidden">
                <Gov2Sidebar />
              </div>
            )}
            <ReferendumDetailMultiTabs />
          </ContentWithComment>
        </ReferendaContentWrapper>
        {!showMobileSidebar && (
          <div className="max-md:hidden">
            <Gov2Sidebar />
          </div>
        )}
      </MaybeSimaContent>
    </ReferendumInfoProvider>
  );
}
