import React from "react";
import PrimaryButton from "next-common/lib/button/primary";
import usePolkassemblyLink from "next-common/hooks/polkassembly/usePolkassemblyLink";

export default function PolkassemblyCommentButton() {
  const link = usePolkassemblyLink();
  if (!link) return null;

  return (
    <div className="mt-12 flex justify-end">
      <a href={link} target="_blank" rel="noreferrer">
        <PrimaryButton>Comment on Polkassembly</PrimaryButton>
      </a>
    </div>
  );
}
