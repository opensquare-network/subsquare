import { createContext, useCallback, useContext } from "react";
import { useOnchainData } from "next-common/context/post";
import { Binary } from "polkadot-api";
import { decodeReferendumCall } from "next-common/hooks/preimages/papi/decodeReferendumCall";
import useRelayChainMetadata from "next-common/hooks/preimages/useRelayChainMetadata";
import { useConditionalContextPapi } from "../migration/conditionalPapi";
import useCallResult from "../referenda/call/useCallResult";

async function fetchPreimage(papi, preimageHash, signal) {
  const [statusFor, requestStatusFor] = await Promise.allSettled([
    papi.query.Preimage.StatusFor.getValue(preimageHash),
    papi.query.Preimage.RequestStatusFor.getValue(preimageHash),
  ]);

  const request = requestStatusFor.value?.value;
  const preimageLen =
    request?.maybeLen ??
    request?.maybe_len ??
    request?.len ??
    statusFor.value?.value?.len;
  if (signal.aborted || preimageLen == null) return null;

  return papi.query.Preimage.PreimageFor.getValue([preimageHash, preimageLen]);
}

function useReferendumCall() {
  const onchainData = useOnchainData();
  const { proposalHash, indexer, inlineCall, proposal } = onchainData || {};
  const blockHash = proposal?.indexer?.blockHash || indexer?.blockHash;
  const { client, api, isMigratedHub } = useConditionalContextPapi();
  const loadRelayMetadata = useRelayChainMetadata(isMigratedHub);

  const hex = inlineCall?.hex;
  const load = useCallback(
    async (signal) => {
      if (!hex && !proposalHash) return null;
      const bytes = hex
        ? Binary.fromHex(hex)
        : await fetchPreimage(api, proposalHash, signal);
      if (signal.aborted || !bytes) return null;
      return decodeReferendumCall(bytes, {
        client,
        blockHash,
        loadRelayMetadata,
        signal,
      });
    },
    [api, client, proposalHash, blockHash, hex, loadRelayMetadata],
  );
  const { call, isLoading } = useCallResult(
    api && client && blockHash ? load : null,
  );
  return {
    callTreeData: call?.proposal ?? null,
    isLoading,
    ...(call?.warning && { warning: call.warning }),
  };
}

export const PapiCallTreeContext = createContext(null);

export default function PapiCallTreeProvider({ children }) {
  const result = useReferendumCall();

  return (
    <PapiCallTreeContext.Provider value={result}>
      {children}
    </PapiCallTreeContext.Provider>
  );
}

export function usePapiCallTree() {
  return useContext(PapiCallTreeContext);
}
