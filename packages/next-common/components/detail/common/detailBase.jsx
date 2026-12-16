import { usePost } from "next-common/context/post";
import React from "react";
import PostEdit from "next-common/components/post/postEdit";
import MaliciousHead from "next-common/components/detail/maliciousHead";
import { useSelector } from "react-redux";
import { isEditingPostSelector } from "next-common/store/reducers/userSlice";
import useSetEdit from "./hooks/useSetEdit";

export default function DetailContentBase(props) {
  const isEditing = useSelector(isEditingPostSelector);
  const setIsEdit = useSetEdit();
  return (
    <DetailContent {...props} isEditing={isEditing} setIsEdit={setIsEdit} />
  );
}

export function DetailContent({
  head,
  title,
  meta,
  children,
  isEditing,
  setIsEdit,
}) {
  const post = usePost();
  if (!post) {
    return null;
  }

  if (isEditing) {
    return <PostEdit setIsEdit={setIsEdit} />;
  }

  return (
    <div>
      {post?.isMalicious && <MaliciousHead />}

      {head}

      {title}
      {title && meta && <div className="py-2" />}
      {meta}

      {children}
    </div>
  );
}
