import { useMemo } from "react";
import normalizeCall from "next-common/components/democracy/metadata/normalize";
import { useConditionalContextApi } from "next-common/context/migration/conditionalApi";

function resolveHash(value) {
  if (typeof value === "string") return value;
  return value?.lookup?.hash ?? value?.legacy?.hash;
}

function decodeInlineCall(api, bytes) {
  if (!api || !bytes) return null;
  try {
    const proposal = api.registry.createType("Proposal", bytes);
    return { hash: proposal.hash.toString(), call: normalizeCall(proposal) };
  } catch {
    return null;
  }
}

export default function useReferendumCall(data, status) {
  const api = useConditionalContextApi();
  const { proposal, proposalHash } = status;
  const bytes = proposal?.inline;
  const inline = useMemo(() => decodeInlineCall(api, bytes), [api, bytes]);
  const preImage = data.preImage ?? data.preimage;
  return {
    hash:
      resolveHash(proposalHash) ??
      resolveHash(data.proposalHash) ??
      resolveHash(data.meta?.proposalHash) ??
      resolveHash(data.hash) ??
      resolveHash(proposal) ??
      inline?.hash ??
      preImage?.hash,
    call: preImage?.call ?? data.call ?? inline?.call,
    shorten: preImage?.shorten,
  };
}
