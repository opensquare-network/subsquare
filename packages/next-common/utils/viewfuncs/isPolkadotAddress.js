import { isAddress } from "@polkadot/util-crypto";

export function isPolkadotAddress(address) {
  return (
    typeof address === "string" &&
    /^[A-HJ-NP-Za-km-z1-9]{46,49}$/.test(address) &&
    isAddress(address)
  );
}
