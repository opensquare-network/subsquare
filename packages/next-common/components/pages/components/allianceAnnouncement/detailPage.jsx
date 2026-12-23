import React from "react";
import DetailLayout from "next-common/components/layout/DetailLayout";
import DetailContentBase from "next-common/components/detail/common/detailBase";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import PostTitle from "next-common/components/detail/common/Title";
import PostMeta from "next-common/components/detail/container/Meta";
import AnnouncementTag from "next-common/components/tags/state/announcement";
import IpfsLink from "next-common/components/alliance/ipfsLink";
import NotFound from "next-common/components/notFound";
import MaybeSimaDiscussionArticleContent from "next-common/components/maybeSimaDiscussionArticleContent";
import { OffChainArticleActionsProvider } from "next-common/noSima/context/articleActionsProvider";
import { OffChainCommentActionsProvider } from "next-common/noSima/context/commentActionsProvider";
import { usePost, usePostState, usePostTitle } from "next-common/context/post";
import AllianceAnnouncementPostProvider from "next-common/context/post/AllianceAnnouncementPostProvider";
import useDetailPageSeoInfo from "next-common/hooks/common/useDetailPageSeoInfo";
import useSubscribeAnnouncement from "next-common/hooks/alliance/useSubscribeAnnouncement";
import { getAnnouncementCid } from "next-common/utils/alliance/announcement";
import AnnouncementNavigation from "./navigation";
import AnnouncementTabs from "./tabs";

function AnnouncementContent() {
  useSubscribeAnnouncement();
  const post = usePost();
  const state = usePostState();
  const cid = getAnnouncementCid(post);
  const motion = post.onchainData?.motion ?? post.motion;
  return (
    <OffChainArticleActionsProvider>
      <OffChainCommentActionsProvider>
        <ContentWithComment>
          <DetailContentBase
            head={<AnnouncementNavigation motion={motion} cid={cid} />}
            title={<PostTitle />}
            meta={
              <PostMeta state={state && <AnnouncementTag state={state} />}>
                {cid && <IpfsLink cid={cid} />}
              </PostMeta>
            }
          >
            <MaybeSimaDiscussionArticleContent />
          </DetailContentBase>
          <AnnouncementTabs
            cid={cid}
            motion={motion}
            timeline={post.onchainData?.timeline ?? post.timeline}
          />
        </ContentWithComment>
      </OffChainCommentActionsProvider>
    </OffChainArticleActionsProvider>
  );
}

function AnnouncementLayout() {
  const post = usePost();
  const seoInfo = useDetailPageSeoInfo();
  const title = usePostTitle();
  return (
    <DetailLayout seoInfo={{ ...seoInfo, title: post ? title : undefined }}>
      {post ? <AnnouncementContent /> : <NotFound />}
    </DetailLayout>
  );
}

export default function AnnouncementDetailPage({ detail }) {
  return (
    <AllianceAnnouncementPostProvider post={detail}>
      <AnnouncementLayout />
    </AllianceAnnouncementPostProvider>
  );
}
