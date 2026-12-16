import React from "react";
import TypeTag from "../common/TypeTag";
import UpdatedTime from "../common/UpdatedTime";
import Tag from "../../tags/state/tag";
import { usePost, usePostStateArgs, usePostState } from "../../../context/post";
import { useDetailType } from "../../../context/page";
import PostLabels from "../../postLabels";
import PostMetaBase from "./postMeta/metaBase";
import CommentsMeta from "./postMeta/comments";

export default function PostMeta({ children }) {
  const postState = usePostState();
  const detailType = useDetailType();
  const post = usePost();
  const stateArgs = usePostStateArgs();

  return (
    <PostMetaBase
      state={
        postState && (
          <Tag state={postState} category={detailType} args={stateArgs} />
        )
      }
    >
      <TypeTag type={detailType} />
      <UpdatedTime />
      <CommentsMeta />
      {children}
      <PostLabels labels={post.labels} />
    </PostMetaBase>
  );
}
