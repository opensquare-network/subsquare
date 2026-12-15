import React, { useEffect, useState } from "react";
import { useOnchainData } from "next-common/context/post";
import getCallByPreimageHash from "next-common/services/preimages/call";
import RawCallProvider from "next-common/context/call/raw";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";

function getPreimageHash({ preImage, preimage, meta, hash, proposalHash }) {
  const value =
    preImage?.hash ??
    preimage?.hash ??
    meta?.proposalHash ??
    hash ??
    proposalHash;
  return typeof value === "string"
    ? value
    : value?.lookup?.hash ?? value?.legacy?.hash;
}

function useDemocracyReferendumCall(proposalHash) {
  const data = useOnchainData();
  const hash = proposalHash ?? getPreimageHash(data);
  const api = useConditionalContextApi();
  const error = useConditionalContextApiError();
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!api || !hash || error) return;
    let cancelled = false;
    const save = (call) => {
      if (!cancelled) setResult({ api, hash, call });
    };
    getCallByPreimageHash(api, hash).then(save, () => save(null));
    return () => {
      cancelled = true;
    };
  }, [api, hash, error]);

  // A reused hash may decode differently against another block's runtime.
  const current =
    result && result.api === api && result.hash === hash && !error;
  return {
    isLoading: !!hash && !error && !current,
    call: current ? result.call : null,
  };
}

export default function DemocracyReferendumCallProvider({ children, hash }) {
  const { call, isLoading } = useDemocracyReferendumCall(hash);

  return (
    <RawCallProvider call={call} isLoading={isLoading}>
      {children}
    </RawCallProvider>
  );
}
