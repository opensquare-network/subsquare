import { useCallback } from "react";
import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { noop } from "lodash-es";
import { wrapTransaction } from "next-common/utils/sendTransaction";
import { useContextApi } from "next-common/context/api";
import { useSendTransaction } from "next-common/hooks/useSendTransaction";
import { useMaybeMultisigCallback } from "./useMaybeMultisigCallback";

export default function useTxSubmission({
  api,
  submissionKey,
  getTxFunc = noop,
  onFinalized = noop,
  onInBlock = noop,
  onSubmitted = noop,
  onCancelled = noop,
  onTxError = noop,
  onTxStart = noop,
}) {
  const defaultApi = useContextApi();
  const apiToUse = api || defaultApi;
  const signerAccount = useSignerAccount();
  const { sendTxFunc, isSubmitting, isWrapping } = useSendTransaction(
    apiToUse,
    undefined,
    submissionKey,
  );
  const {
    onInBlock: maybeMultisigOnInBlock,
    onFinalized: maybeMultisigOnFinalized,
  } = useMaybeMultisigCallback({ onInBlock, onFinalized });

  const doSubmit = useCallback(
    (...args) =>
      sendTxFunc({
        getTx: async (signal) => {
          const tx = await getTxFunc(...args);
          if (!tx || signal.aborted) return;
          const wrap = (item) => wrapTransaction(apiToUse, item, signerAccount);
          return Array.isArray(tx) ? Promise.all(tx.map(wrap)) : wrap(tx);
        },
        multisig: signerAccount?.multisig,
        onTxStart,
        onSubmitted,
        onInBlock: maybeMultisigOnInBlock,
        onFinalized: maybeMultisigOnFinalized,
        onCancelled,
        onTxError,
      }),
    [
      apiToUse,
      signerAccount,
      getTxFunc,
      sendTxFunc,
      onTxStart,
      onSubmitted,
      maybeMultisigOnInBlock,
      maybeMultisigOnFinalized,
      onCancelled,
      onTxError,
    ],
  );

  return { isWrapping, isSubmitting, doSubmit };
}
