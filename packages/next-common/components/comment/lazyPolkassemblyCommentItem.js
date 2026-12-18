import dynamic from "next/dynamic";
import CommentSkeleton from "./commentSkeleton";

export default dynamic(() => import("./polkassemblyCommentItem"), {
  loading: CommentSkeleton,
});
