import { createContext, useCallback, useContext } from "react";
import { useOnchainData } from "next-common/context/post";
import { Binary } from "polkadot-api";
import {
  getBlockMetadata,
  getMetadata,
} from "next-common/utils/callDecoder/decoder.mjs";
import { decodePreimageCall } from "next-common/utils/preimage/decodeCall.mjs";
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
  const { client, api } = useConditionalContextPapi();

  const hex = inlineCall?.hex;
  const load = useCallback(
    async (signal) => {
      if (!hex && !proposalHash) return null;
      const bytes = hex
        ? Binary.fromHex(hex)
        : await fetchPreimage(api, proposalHash, signal);
      if (signal.aborted || !bytes) return null;
      const decoded = await decodePreimageCall(
        bytes,
        [() => getBlockMetadata(client, blockHash), () => getMetadata(client)],
        signal,
      );
      return decoded?.proposal ?? null;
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
