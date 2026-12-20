import { formatNumber } from "@polkadot/util";

export function preimageLengthWarning(actual, stored) {
  if (typeof stored !== "number" || actual === stored) return null;
  return `Decoded call length does not match on-chain stored preimage length (${formatNumber(
    actual,
  )} bytes vs ${formatNumber(stored)} bytes)`;
}
