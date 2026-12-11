import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import PolkassemblyUser from "next-common/components/user/polkassemblyUser";
import DVTag from "../detail/common/DVTag";

export default function PolkassemblyCommentUser({ user }) {
  const { showDvTag } = useCommentBehavior();

  if (!user) {
    return null;
  }

  if (showDvTag) {
    return (
      <div className="flex items-center gap-x-2">
        <PolkassemblyUser user={user} />
        <DVTag address={user.address} />
      </div>
    );
  }

  return <PolkassemblyUser user={user} />;
}
