import { useCallback, useMemo } from "react";
import { useContextApi } from "next-common/context/api";
import {
  NATIVE_ASSET_TYPE,
  useSignerAccount,
} from "next-common/components/popupWithSigner/context";
import { useFeeAssetInfo } from "next-common/components/popupWithSigner/context/feeAsset";
import useAsyncQuery from "./useAsyncQuery";

async function convertFeeToAsset(
  api,
  { partialFee, weight },
  location,
  signal,
) {
  if (!location) return BigInt(partialFee.toString());
  const { transactionPaymentApi, xcmPaymentApi } = api.call;
  const nativeFee = await transactionPaymentApi.queryWeightToFee(weight);
  signal.throwIfAborted();
  const assetFee = await xcmPaymentApi.queryWeightToAssetFee(weight, location);
  if (!assetFee.isOk) throw new Error("queryWeightToAssetFee failed");
  return (
    (BigInt(partialFee.toString()) * BigInt(assetFee.asOk.toString())) /
    BigInt(nativeFee.toString())
  );
}

export default function useGasFeeEstimate(getTxFunc, feeAssetType) {
  const api = useContextApi();
  const address = useSignerAccount()?.realAddress;
  const { location } = useFeeAssetInfo(feeAssetType);

  // A builder can be asynchronous. Only estimate transactions from this visit.
  const build = useMemo(() => {
    if (!api || !address || typeof getTxFunc !== "function") return null;
    return () => getTxFunc();
  }, [api, address, getTxFunc]);
  const built = useAsyncQuery(build);
  const tx = built?.value ?? null;

  const estimate = useCallback(
    async (signal) => {
      const txs = Array.isArray(tx) ? tx : [tx];
      if (!txs.length) return null;
      const infos = await Promise.all(
        txs.map((item) => item.paymentInfo(address)),
      );
      signal.throwIfAborted();
      if (feeAssetType === NATIVE_ASSET_TYPE) {
        return infos
          .map((info) => info.partialFee)
          .reduce((sum, fee) => sum.add(fee));
      }

      // Round each transaction separately before adding the fees of a split batch.
      let total = 0n;
      for (const info of infos) {
        signal.throwIfAborted();
        total += await convertFeeToAsset(api, info, location, signal);
      }
      return total;
    },
    [api, tx, address, feeAssetType, location],
  );
  const result = useAsyncQuery(tx ? estimate : null);
  return {
    gasFee: result?.value ?? null,
    isGasFeeLoading: !!build && (!built || (!!tx && !result)),
    tx,
  };
}
