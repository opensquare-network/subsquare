import { createContext, useCallback, useContext } from "react";
import { useOnchainData } from "next-common/context/post";
import { Binary } from "polkadot-api";
import {
  decodeCallTree,
  getBlockMetadata,
  getMetadata,
} from "next-common/utils/callDecoder/decoder.mjs";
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

async function decodeCallTreeWithFallback(client, bytes, blockHash, signal) {
  try {
    const metadata = await getBlockMetadata(client, blockHash);
    if (signal.aborted) return null;
    if (metadata) return decodeCallTree(bytes, metadata);
  } catch (e) {
    if (signal.aborted) return null;
    console.warn("Failed to decode call with block metadata:", e);
  }

  const metadata = await getMetadata(client);
  return signal.aborted || !metadata ? null : decodeCallTree(bytes, metadata);
}

function useReferendumCall() {
  const onchainData = useOnchainData();
  const { proposalHash, indexer, inlineCall, proposal } = onchainData || {};
  const blockHash = proposal?.indexer?.blockHash || indexer?.blockHash;
  const { client, api } = useConditionalContextPapi();

  const hex = inlineCall?.hex;
  const load = useCallback(
    async (signal) => {
      if (!hex && !proposalHash) return null;
      const bytes = hex
        ? Binary.fromHex(hex)
        : await fetchPreimage(api, proposalHash, signal);
      if (signal.aborted || !bytes) return null;
      return decodeCallTreeWithFallback(client, bytes, blockHash, signal);
    },
    [api, client, proposalHash, blockHash, hex],
  );
  const { call, isLoading } = useCallResult(
    api && client && blockHash ? load : null,
  );
  return { callTreeData: call, isLoading };
}

export const PapiCallTreeContext = createContext(null);

export default function PapiCallTreeProvider({ children }) {
  const { callTreeData, isLoading } = useReferendumCall();

  return (
    <PapiCallTreeContext.Provider value={{ callTreeData, isLoading }}>
      {children}
    </PapiCallTreeContext.Provider>
  );
}

export function usePapiCallTree() {
  return useContext(PapiCallTreeContext);
}
