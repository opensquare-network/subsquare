import React from "react";
import PrimaryButton from "next-common/lib/button/primary";
import { useChainSettings } from "next-common/context/chain";
import { usePost } from "next-common/context/post";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import { getPolkassemblyLink } from "next-common/utils/polkassembly";

export default function PolkassemblyCommentButton() {
  const { usePolkassemblyBackupData } = useChainSettings();
  const { detailType } = useCommentBehavior();
  const post = usePost();
  if (usePolkassemblyBackupData || post?.polkassemblyId == null) return null;

  return (
    <div className="mt-12 flex justify-end">
      <a
        href={getPolkassemblyLink(detailType, post)}
        target="_blank"
        rel="noreferrer"
      >
        <PrimaryButton>Comment on Polkassembly</PrimaryButton>
      </a>
    </div>
  );
}
