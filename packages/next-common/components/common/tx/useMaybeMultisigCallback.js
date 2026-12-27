import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import { useCallback } from "react";
import { useDispatch } from "react-redux";
import useMultisigRefresh from "next-common/components/multisigs/useMultisigRefresh";

export function useMaybeMultisigCallback({ onInBlock, onFinalized }) {
  const signerAccount = useSignerAccount();
  const dispatch = useDispatch();
  const refresh = useMultisigRefresh();
  const multisigOnInBlock = useCallback(
    (data) => {
      if (data.multisigOutcome === "approval") {
        dispatch(
          newSuccessToast(
            "Multisig approval recorded. Waiting for other signatories.",
          ),
        );
      } else if (data.multisigOutcome === "executed") {
        onInBlock?.(data);
      }
    },
    [dispatch, onInBlock],
  );

  const multisigOnFinalized = useCallback(
    (data) => {
      refresh();
      if (data?.multisigOutcome === "executed") onFinalized?.(data);
    },
    [refresh, onFinalized],
  );

  return signerAccount?.multisig
    ? { onInBlock: multisigOnInBlock, onFinalized: multisigOnFinalized }
    : { onInBlock, onFinalized };
}
