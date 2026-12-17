import { isNil } from "lodash-es";
import { BN } from "@polkadot/util";

export function unwrapMaybeValue(value) {
  if (isNil(value)) {
    return null;
  }

  if (value?.type === "Some") {
    return value.value;
  }

  if (value?.type === "None") {
    return null;
  }

  return value;
}

export function toPreimageLength(value) {
  const unwrappedValue = unwrapMaybeValue(value);
  if (isNil(unwrappedValue)) {
    return null;
  }

  if (BN.isBN(unwrappedValue)) {
    return unwrappedValue;
  }

  return new BN(String(unwrappedValue));
}

export function convertPapiDepositTuple(tuple) {
  const unwrappedTuple = unwrapMaybeValue(tuple);
  if (!unwrappedTuple) {
    return undefined;
  }

  return {
    amount: unwrappedTuple[1],
    who: unwrappedTuple[0].toString(),
  };
}
