import { useCallback } from "react";
import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { useContextApi } from "next-common/context/api";
import useAsyncQuery from "./useAsyncQuery";

function getNonce(account) {
  return account.nonce.toNumber();
}

export default function useAccountNonce() {
  const api = useContextApi();
  const realAddress = useSignerAccount()?.realAddress;
  const canLoad =
    !!realAddress && typeof api?.query?.system?.account === "function";
  const load = useCallback(
    () => api.query.system.account(realAddress),
    [api, realAddress],
  );
  const result = useAsyncQuery(canLoad ? load : null, getNonce);

  return { accountNonce: result?.value, isLoading: canLoad && !result };
}
