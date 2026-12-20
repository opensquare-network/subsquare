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
import { useCallback, useState } from "react";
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

export function useSendTransaction() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dispatch = useDispatch();
  const signerAccount = useSignerAccount();
  const isWatchOnly = useIsWatchOnly();
  const setSigner = useSetSigner();
  const { sdk: signetSdk } = useSignetSdk();
  const { sendVaultTx } = useVaultSigner();

  const { signWcTx } = useWalletConnect();
  const buildPayload = useWalletConnectBuildPayload();
  const { feeAssetInfo } = useFeeAssetConfig();

  const sendTxFunc = useCallback(
    async ({
      api,
      tx,
      onTxStart = noop,
      onInBlock = noop,
      onSubmitted = noop,
      onFinalized = noop,
      onCancelled = noop,
      onTxError = noop,
    }) => {
      if (!api) {
        dispatch(newErrorToast("Chain api cannot be empty"));
        return;
      }

      if (!signerAccount) {
        dispatch(newErrorToast("Signer account not found"));
        return;
      }

      if (isWatchOnly) {
        dispatch(newErrorToast(WATCH_ONLY_TOOLTIP_TEXT));
        return;
      }

      try {
        await setSigner(api, signerAccount);
      } catch (e) {
        dispatch(newErrorToast(e.message));
        onTxError(e);
        return;
      }

      const noWaitForFinalized = isEmptyFunc(onFinalized);
      const totalSteps = noWaitForFinalized ? 2 : 3;
      const toastId = newToastId();
      let releaseApi;

      const onStarted = () => {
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
        onSubmitted();
      };

      const _onInBlock = (data) => {
        setIsSubmitting(false);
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
        releaseApi?.();
        setIsSubmitting(false);
        dispatch(removeToast(toastId));
        if (e.message === "Cancelled") {
          dispatch(newWarningToast(e.message));
          onCancelled();
        } else {
          dispatch(newErrorToast(e.message));
        }
        onTxError?.(e);
      };

      setIsSubmitting(true);

      try {
        if (shouldSendMimirTx(signerAccount)) {
          const handled = await maybeSendMimirTx({
            api,
            tx,
            onStarted,
            onInBlock: _onInBlock,
            onSubmitted: _onSubmitted,
            onFinalized: _onFinalized,
            onError,
            signerAddress: signerAccount?.address,
            feeAssetLocation: feeAssetInfo?.location,
          });
          if (handled) {
            return;
          }
        }

        if (shouldSendSignetTx(signerAccount)) {
          const handled = await maybeSendSignetTx({
            sdk: signetSdk,
            tx,
            onStarted: () => {
              dispatch(newPendingToast(toastId, "Waiting for signing..."));
              onTxStart?.();
            },
            onSubmitted: () => {
              dispatch(newSuccessToast("Multisig transaction submitted"));
              setIsSubmitting(false);
              onSubmitted();
            },
            onEnded: () => {
              dispatch(removeToast(toastId));
              setIsSubmitting(false);
            },
            onError,
          });
          if (handled) {
            return;
          }
        }

        if (shouldSendEvmTx(signerAccount)) {
          const hydradxMultiFee = await shouldSendHydraDXMultiFeeTx(
            api,
            signerAccount,
          );
          if (hydradxMultiFee) {
            await sendHydraDXMultiFeeEvmTx({
              api,
              data: tx.inner.toU8a(),
              onStarted,
              onInBlock: _onInBlock,
              onSubmitted: _onSubmitted,
              onFinalized: _onFinalized,
              onError,
              signerAddress: signerAccount?.address,
            });
            return;
          }

          await sendEvmTx({
            api,
            data: tx.inner.toU8a(),
            onStarted,
            onInBlock: _onInBlock,
            onSubmitted: _onSubmitted,
            onError,
            signerAddress: signerAccount?.address,
          });
          return;
        }

        if (shouldSendWalletConnectTx(signerAccount)) {
          await sendWalletConnectTx({
            api,
            tx,
            signerAddress: signerAccount?.address,
            buildPayload,
            signWcTx,
            onStarted,
            onInBlock: _onInBlock,
            onSubmitted: _onSubmitted,
            onFinalized: _onFinalized,
            onError,
            feeAssetLocation: feeAssetInfo?.location,
          });

          return;
        }
        if (shouldSendPolkadotVaultConnectTx(signerAccount)) {
          await sendVaultTx({
            api,
            tx,
            onStarted: () => {
              dispatch(newPendingToast(toastId, "Waiting for signing..."));
              onTxStart?.();
            },
            onInBlock: _onInBlock,
            onSubmitted: _onSubmitted,
            onFinalized: _onFinalized,
            onError,
            signerAddress: signerAccount?.address,
            feeAssetLocation: feeAssetInfo?.location,
          });
          return;
        }

        await signAndSendSubstrateTx({
          api,
          tx,
          onStarted,
          onInBlock: _onInBlock,
          onSubmitted: _onSubmitted,
          onFinalized: _onFinalized,
          onError,
          signerAddress: signerAccount?.address,
          feeAssetLocation: feeAssetInfo?.location,
        });
      } catch (e) {
        releaseApi?.();
        dispatch(newErrorToast(e.message));
        onTxError(e);
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      buildPayload,
      dispatch,
      isWatchOnly,
      signerAccount,
      signetSdk,
      setSigner,
      sendVaultTx,
      signWcTx,
      feeAssetInfo,
    ],
  );

  return {
    sendTxFunc,
    isSubmitting,
  };
}
