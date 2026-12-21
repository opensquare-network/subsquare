import { u8aConcat } from "@polkadot/util";
import Chains from "next-common/utils/consts/chains";
import { encodeAddressToChain } from "next-common/services/address";
import isEvmChain from "next-common/utils/isEvmChain";
import { StatemintFellowShipTreasuryAccount } from "./assetHub";

const EMPTY_U8A_32 = new Uint8Array(32);

export const fixedTreasuryAccounts = {
  [Chains.kintsugi]: "a3cgeH7D28bBsHY4hGLzxkMFUcFQmjGgDa2kmxg3D9Z6AyhtL",
  [Chains.interlay]: "wd9yNSwR7YL4Y4PEtY4pUxYR2jeVdsgwyoN8fwVc9196VMAt4",
  // Collectives uses the treasury account on Polkadot Asset Hub.
  [Chains.collectives]: StatemintFellowShipTreasuryAccount,
};

export function deriveTreasuryAccount(chain, palletId) {
  const account = u8aConcat(
    "modl",
    palletId || "py/trsry",
    EMPTY_U8A_32,
  ).subarray(0, 32);
  return isEvmChain() ? account : encodeAddressToChain(account, chain);
}
