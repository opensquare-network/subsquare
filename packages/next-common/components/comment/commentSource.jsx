import { useIsUniversalPostComments } from "next-common/hooks/usePostComments";
import Tooltip from "../tooltip";
import ExternalLink from "../externalLink";
import usePolkassemblyLink from "next-common/hooks/polkassembly/usePolkassemblyLink";
import { LinkPolkassembly, LinkSubsquare } from "@osn/icons/subsquare";
import { cn } from "next-common/utils";
import { useComment } from "./context";

export default function CommentSource() {
  const comment = useComment();
  const isUniversalComments = useIsUniversalPostComments();

  if (!isUniversalComments) {
    return null;
  }

  if (comment?.comment_source === "polkassembly") {
    return <PolkassemblyCommentSource />;
  }

  return <SubsquareCommentSource />;
}

export function SubsquareCommentSource() {
  return (
    <Tooltip content="Comment from SubSquare" className="ml-2">
      <LinkSubsquare className="w-4 h-4 [&_path]:fill-textTertiary" />
    </Tooltip>
  );
}

export function PolkassemblyCommentSource() {
  const link = usePolkassemblyLink();
  const comment = useComment();

  if (!link || comment?.id == null) {
    return (
      <Tooltip content="Comment from Polkassembly" className="ml-2">
        <LinkPolkassembly
          className={cn("w-4 h-4", "[&_path]:fill-textTertiary")}
        />
      </Tooltip>
    );
  }

  return (
    <Tooltip content="Comment from Polkassembly" className="ml-2">
      <ExternalLink href={`${link}#${comment.id}`} externalIcon={false}>
        <LinkPolkassembly
          className={cn(
            "w-4 h-4",
            "[&_path]:fill-textTertiary",
            "[&_path]:hover:fill-textSecondary",
          )}
        />
      </ExternalLink>
    </Tooltip>
  );
}
