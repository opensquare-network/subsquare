import { useCallback } from "react";
import { useOnchainData } from "next-common/context/post";
import { parsePreImageCall } from "next-common/components/proposal/preImage";
import getCallByPreimageHash from "next-common/services/preimages/call";
import RawCallProvider from "next-common/context/call/raw";
import { useConditionalContextApi } from "next-common/context/migration/conditionalApi";
import useCallResult from "./useCallResult";

function useReferendumCall() {
  const onchainData = useOnchainData();
  const { inlineCall, proposalHash: hash } = onchainData || {};
  const hex = inlineCall?.hex;
  const api = useConditionalContextApi();
  const load = useCallback(async () => {
    if (hex) return parsePreImageCall(hex, api);
    return hash ? getCallByPreimageHash(api, hash) : null;
  }, [api, hash, hex]);
  return useCallResult(api ? load : null);
}

export default function ReferendumCallProvider({ children }) {
  const { call, isLoading } = useReferendumCall();

  return (
    <RawCallProvider call={call} isLoading={isLoading}>
      {children}
    </RawCallProvider>
  );
}
