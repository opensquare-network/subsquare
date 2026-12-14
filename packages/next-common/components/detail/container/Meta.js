import React from "react";
import TypeTag from "../common/TypeTag";
import UpdatedTime from "../common/UpdatedTime";
import Tag from "../../tags/state/tag";
import { usePost, usePostStateArgs, usePostState } from "../../../context/post";
import { detailPageCategory } from "../../../utils/consts/business/category";
import { useDetailType } from "../../../context/page";
import IpfsLink from "../../alliance/ipfsLink";
import PostLabels from "../../postLabels";
import PostMetaBase from "./postMeta/metaBase";
import CommentsMeta from "./postMeta/comments";
import dynamic from "next/dynamic";

const FellowshipApplicationTag = dynamic(
  () => import("next-common/components/tags/state/fellowshipApplication"),
  {
    ssr: false,
  },
);

export default function PostMeta() {
  const postState = usePostState();
  const detailType = useDetailType();
  const post = usePost();
  const stateArgs = usePostStateArgs();

  const isFellowshipApplication =
    detailType === detailPageCategory.FELLOWSHIP_APPLICATION;

  let mateState;
  if (postState) {
    mateState = (
      <Tag state={postState} category={detailType} args={stateArgs} />
    );
  }

  if (isFellowshipApplication && post) {
    mateState = <FellowshipApplicationTag state={post.status} />;
  }

  return (
    <PostMetaBase state={mateState}>
      <TypeTag type={detailType} />
      <UpdatedTime />
      <CommentsMeta />
      {detailPageCategory.ALLIANCE_ANNOUNCEMENT === detailType && (
        <IpfsLink cid={post.cid} />
      )}
      <PostLabels labels={post.labels} />
    </PostMetaBase>
  );
}
