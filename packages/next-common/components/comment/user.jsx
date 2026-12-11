import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import DVTag from "../detail/common/DVTag";
import SystemUser from "../user/systemUser";

export default function CommentUser({ author }) {
  const { showDvTag } = useCommentBehavior();

  if (showDvTag) {
    return (
      <div className="flex items-center gap-x-2">
        <SystemUser user={author} />
        <DVTag address={author?.address} />
      </div>
    );
  }

  return <SystemUser user={author} />;
}
