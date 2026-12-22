import { useCallback, useReducer } from "react";
import { isFunction } from "@polkadot/util";
import { useContextApi } from "next-common/context/api";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";

export const ZERO_ACCOUNT =
  "0x9876543210abcdef9876543210abcdef9876543210abcdef9876543210abcdef";

const EMPTY_STATE = {};

export function convertWeight(weight) {
  if (weight.proofSize) {
    const refTime = weight.refTime.toBn();
    return { v1Weight: refTime, v2Weight: weight };
  }
  if (weight.refTime) {
    const refTime = weight.refTime.toBn();
    return { v1Weight: refTime, v2Weight: { refTime } };
  }
  const refTime = weight.toBn();
  return { v1Weight: refTime, v2Weight: { refTime } };
}

function normalizeWeight({ api, call, paymentInfo }) {
  const isWeightV2 = !isFunction(api.registry.createType("Weight").toBn);
  const { v1Weight, v2Weight } = convertWeight(paymentInfo.weight);
  return {
    isWeightV2,
    encodedCallLength: call.encodedLength,
    v1Weight,
    v2Weight,
    weight: isWeightV2 ? v2Weight : v1Weight,
  };
}

export default function useWeight(call) {
  const api = useContextApi();
  const [attempt, retry] = useReducer((value) => value + 1, 0);
  const load = useCallback(async () => {
    if (!api.call?.transactionPaymentApi) {
      throw new Error("Transaction payment API is unavailable");
    }
    const paymentInfo = await api.tx(call).paymentInfo(ZERO_ACCOUNT);
    return { api, call, paymentInfo };
    // Retry the same call without retaining the rejected request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, call, attempt]);
  const result = useAsyncQuery(api && call ? load : null, normalizeWeight);
  return {
    state: result?.value ?? EMPTY_STATE,
    isLoading: !!call && !result,
    failed: !!result?.failed,
    retry,
  };
}
