import React from "react";
import UpdatedTime from "../common/UpdatedTime";
import DetailLabels from "../common/labels";
import PostMetaBase from "./postMeta/metaBase";
import CommentsMeta from "./postMeta/comments";

export default function PostMeta({ typeTag, state, children }) {
  return (
    <PostMetaBase state={state}>
      {typeTag && <div>{typeTag}</div>}
      <UpdatedTime />
      <CommentsMeta />
      {children}
      <DetailLabels />
    </PostMetaBase>
  );
}
