import { useCallback, useReducer } from "react";
import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { useContextApi } from "next-common/context/api";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";

export function useTimepoint(callHash) {
  const api = useContextApi();
  const address = useSignerAccount()?.multisig?.multisigAddress;
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const read = useCallback(async () => {
    const entry = await api.query.multisig.multisigs(address, callHash);
    if (entry?.isSome) return true;
    if (entry?.isNone) return false;
    throw new Error("Invalid multisig storage response");
    // A retry must start a new query for the same storage key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, address, callHash, attempt]);
  const result = useAsyncQuery(api && address && callHash ? read : null);
  return {
    canPropose: result?.value === false,
    exists: result?.value === true,
    failed: result?.failed,
    retry,
  };
}
