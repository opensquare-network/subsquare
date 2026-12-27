import {
  useFeeAssetConfig,
  useSetSigner,
  useSignerAccount,
} from "next-common/components/popupWithSigner/context";
import WalletTypes from "next-common/utils/consts/walletTypes";
import shouldSendEvmTx from "next-common/utils/shouldSendEvmTx";
import {
  maybeSendMimirTx,
  maybeSendSignetTx,
  sendEvmTx,
  signAndSendSubstrateTx,
  sendHydraDXMultiFeeEvmTx,
} from "next-common/utils/sendTransaction";
import { useDispatch } from "react-redux";
import { useCallback } from "react";
import useSubmission from "./useSubmission";
import { withMultisigReceipt } from "next-common/utils/sendTransaction/multisigReceipt";
import {
  newErrorToast,
  newPendingToast,
  newSuccessToast,
  newToastId,
  newWarningToast,
  removeToast,
  updatePendingToast,
} from "next-common/store/reducers/toastSlice";
import { noop } from "lodash-es";
import { useSignetSdk } from "next-common/context/signet";
import { isEmptyFunc } from "next-common/utils/isEmptyFunc";
import isHydradx from "next-common/utils/isHydradx";
import { HydradxAssets } from "next-common/utils/hydradx";
import { sendWalletConnectTx } from "next-common/utils/sendTransaction/sendWalletConnectTx";
import retainSubmittedApi from "next-common/utils/sendTransaction/retainSubmittedApi";
import { useWalletConnectBuildPayload } from "next-common/hooks/useWalletConnectBuildPayload";
import { useVaultSigner } from "next-common/context/polkadotVault/vaultSignerProvider";
import { useWalletConnect } from "next-common/context/walletconnect";
import { useIsWatchOnly } from "next-common/context/connectedAccount";
import { WATCH_ONLY_TOOLTIP_TEXT } from "next-common/utils/watchOnly";

function shouldSendSignetTx(signerAccount) {
  return signerAccount?.meta?.source === WalletTypes.SIGNET;
}

function shouldSendMimirTx(signerAccount) {
  return signerAccount?.meta?.source === WalletTypes.MIMIR;
}

function shouldSendWalletConnectTx(signerAccount) {
  return signerAccount?.meta?.source === WalletTypes.WALLETCONNECT;
}
function shouldSendPolkadotVaultConnectTx(signerAccount) {
  return signerAccount?.meta?.source === WalletTypes.POLKADOT_VAULT;
}

async function shouldSendHydraDXMultiFeeTx(api, signerAccount) {
  // Multi fee tx support on HydraDX chain only
  if (!isHydradx()) {
    return false;
  }
  // Make sure the chain has the multi fee tx feature
  if (!api.query.multiTransactionPayment) {
    return false;
  }

  const accountCurrency =
    await api.query.multiTransactionPayment.accountCurrencyMap(
      signerAccount?.address,
    );
  // If fee asset is not set, it use HDX as default
  if (accountCurrency.isNone) {
    return true;
  }

  // If fee asset is not WETH, it should use multi fee tx
  const currencyId = accountCurrency.unwrap();
  return currencyId.toNumber() !== HydradxAssets.WETH.assetId;
}

export function useSendTransaction(api, destinationChain, submissionKey) {
  const dispatch = useDispatch();
  const signerAccount = useSignerAccount();
  const isWatchOnly = useIsWatchOnly();
  const setSigner = useSetSigner();
  const { sdk: signetSdk } = useSignetSdk();
  const { sendVaultTx } = useVaultSigner();

  const { signWcTx } = useWalletConnect();
  const buildPayload = useWalletConnectBuildPayload();
  const { feeAssetInfo, feeAssetType } = useFeeAssetConfig();
  const { run, isSubmitting, isWrapping } = useSubmission({
    api,
    destinationChain,
    submissionKey,
    signer: signerAccount,
    isWatchOnly,
    feeAssetType,
  });

  const sendOne = useCallback(
    async ({
      signal,
      tx,
      sequence,
      multisig,
      onTxStart = noop,
      onInBlock = noop,
      onSubmitted = noop,
      onFinalized = noop,
      onCancelled = noop,
      onTxError = noop,
    }) => {
      const noWaitForFinalized = isEmptyFunc(onFinalized);
      const totalSteps = noWaitForFinalized ? 2 : 3;
      const toastId = newToastId();
      let releaseApi;

      // Wallet adapters call this synchronously at the signing boundary.
      // Once handed off, keep observing the result even if the popup closes.
      let handedOff = false;
      const onStarted = () => {
        signal.throwIfAborted();
        handedOff = true;
        dispatch(
          newPendingToast(toastId, `(1/${totalSteps}) Waiting for signing...`),
        );
        onTxStart?.();
      };

      const _onSubmitted = () => {
        releaseApi = retainSubmittedApi(api);
        dispatch(
          updatePendingToast(
            toastId,
            `(2/${totalSteps}) Submitted, waiting for wrapping...`,
          ),
        );
        if (!signal.aborted) onSubmitted();
      };

      const _onInBlock = (data) => {
        if (noWaitForFinalized) {
          releaseApi?.();
          dispatch(removeToast(toastId));
        } else {
          dispatch(
            updatePendingToast(
              toastId,
              `(3/${totalSteps}) Inblock, waiting for finalization...`,
            ),
          );
        }
        onInBlock(data);
      };

      const _onFinalized = (data) => {
        releaseApi?.();
        dispatch(removeToast(toastId));
        onFinalized(data);
      };

      const onError = (e) => {
        if (signal.aborted && !handedOff) return;
        releaseApi?.();
        dispatch(removeToast(toastId));
        const message = sequence
          ? `Transaction ${sequence.transactionIndex + 1} of ${
              sequence.transactionCount
            }. ${e.message}`
          : e.message;
        if (e.message === "Cancelled") {
          dispatch(newWarningToast(message));
          onCancelled();
        } else {
          dispatch(newErrorToast(message));
        }
        onTxError?.(
          sequence
            ? Object.assign(new Error(message), { cause: e, ...e, ...sequence })
            : e,
        );
      };

      const options = withMultisigReceipt(
        {
          api,
          tx,
          onStarted,
          onInBlock: _onInBlock,
          onSubmitted: _onSubmitted,
          onFinalized: _onFinalized,
          onError,
          signerAddress: signerAccount.address,
          feeAssetLocation: feeAssetInfo?.location,
        },
        multisig,
      );

      try {
        await setSigner(api, signerAccount, signal);
        if (signal.aborted) return;

        if (shouldSendMimirTx(signerAccount)) {
          if (await maybeSendMimirTx(options)) return;
          if (signal.aborted) return;
        }

        if (shouldSendSignetTx(signerAccount)) {
          await maybeSendSignetTx({
            sdk: signetSdk,
            tx,
            onStarted,
            onSubmitted: () => {
              dispatch(newSuccessToast("Multisig transaction submitted"));
              if (!signal.aborted) onSubmitted();
            },
            onEnded: () => dispatch(removeToast(toastId)),
            onError,
          });
          return;
        }

        if (shouldSendEvmTx(signerAccount)) {
          const hydradxMultiFee = await shouldSendHydraDXMultiFeeTx(
            api,
            signerAccount,
          );
          if (signal.aborted) return;
          const send = hydradxMultiFee ? sendHydraDXMultiFeeEvmTx : sendEvmTx;
          await send({ ...options, data: tx.inner.toU8a() });
          return;
        }

        if (shouldSendWalletConnectTx(signerAccount)) {
          await sendWalletConnectTx({ ...options, buildPayload, signWcTx });
          return;
        }

        if (shouldSendPolkadotVaultConnectTx(signerAccount)) {
          // Opening the QR popup is synchronous. Wait for the scan or rejection.
          await new Promise((resolve) => {
            sendVaultTx({
              ...options,
              signal,
              onSubmitted: () => {
                resolve();
                _onSubmitted();
              },
              onError: (error) => {
                resolve();
                options.onError(error);
              },
            });
          });
          return;
        }

        await signAndSendSubstrateTx(options);
      } catch (e) {
        options.onError(e);
      }
    },
    [
      api,
      buildPayload,
      dispatch,
      signerAccount,
      signetSdk,
      setSigner,
      sendVaultTx,
      signWcTx,
      feeAssetInfo,
    ],
  );

  const sendTxFunc = useCallback(
    ({ tx, getTx, ...callbacks }) =>
      run(async (controller, startSending) => {
        const { signal } = controller;
        if (isWatchOnly || !api || !signerAccount) {
          const message = isWatchOnly
            ? WATCH_ONLY_TOOLTIP_TEXT
            : !api
            ? "Chain RPC is not connected yet"
            : "Signer account is not specified";
          dispatch(newErrorToast(message));
          return;
        }
        let prepared;
        try {
          prepared = getTx ? await getTx(signal) : tx;
        } catch (error) {
          if (!signal.aborted) dispatch(newErrorToast(error.message));
          return;
        }
        if (!prepared || signal.aborted) return;
        startSending();
        if (!Array.isArray(prepared)) {
          return sendOne({ ...callbacks, signal, tx: prepared });
        }
        await sendSequence(
          prepared,
          sendOne,
          controller,
          callbacks,
          shouldSendSignetTx(signerAccount),
        );
      }),
    [api, dispatch, isWatchOnly, run, sendOne, signerAccount],
  );

  return { sendTxFunc, isSubmitting, isWrapping };
}

// Wait for inclusion before reading the next nonce. Signet only reports
// submission to its multisig service. Cancellation never completes the batch.
async function sendSequence(txs, sendOne, controller, callbacks, isSignet) {
  if (!txs.length) return;
  const { signal } = controller;
  let hasPendingApproval = false;
  for (const [transactionIndex, tx] of txs.entries()) {
    if (signal.aborted) return;
    const included = await new Promise((resolve) => {
      const finish = (ok) => {
        signal.removeEventListener("abort", stop);
        resolve(ok);
      };
      const stop = () => finish(false);
      signal.addEventListener("abort", stop, { once: true });
      sendOne({
        ...callbacks,
        tx,
        signal,
        sequence: { transactionIndex, transactionCount: txs.length },
        onInBlock(data) {
          finish(true);
          if (data?.multisigOutcome === "approval") hasPendingApproval = true;
          callbacks.onInBlock?.({
            ...data,
            hasPendingApproval,
            hasMore: transactionIndex < txs.length - 1,
            signal,
          });
        },
        onSubmitted() {
          if (isSignet) finish(true);
        },
        onTxError(error) {
          // An earlier chunk may still fail while the next nonce is loading.
          controller.abort(error);
          callbacks.onTxError?.(error);
        },
      }).catch(() => controller.abort());
    });
    if (!included) return;
  }
  if (!signal.aborted) callbacks.onSubmitted?.();
  // All signatures were submitted, but a final approval does not call the
  // business callback. Flush any refresh deferred by earlier executions.
  if (hasPendingApproval) controller.abort();
}
