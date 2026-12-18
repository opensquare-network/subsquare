import { useMemo } from "react";
import { u8aConcat } from "@polkadot/util";
import { Kintsugi, Interlay } from "@interlay/monetary-js";
import { Binary } from "polkadot-api";
import Chains from "next-common/utils/consts/chains";
import { useChain } from "next-common/context/chain";
import { useTreasuryPapiPallet } from "next-common/context/treasury";
import { encodeAddressToChain } from "next-common/services/address";
import isEvmChain from "next-common/utils/isEvmChain";
import useTreasuryQuery from "./useTreasuryQuery";

const EMPTY_U8A_32 = new Uint8Array(32);
const TREASURY_DEFAULT_PALLET_ID = Binary.fromText("py/trsry");
const fixedAccounts = {
  [Chains.kintsugi]: "a3cgeH7D28bBsHY4hGLzxkMFUcFQmjGgDa2kmxg3D9Z6AyhtL",
  [Chains.interlay]: "wd9yNSwR7YL4Y4PEtY4pUxYR2jeVdsgwyoN8fwVc9196VMAt4",
  // Collectives uses the treasury account on Polkadot Asset Hub.
  [Chains.collectives]: "16VcQSRcMFy6ZHVjBvosKmo7FKqTb8ZATChDYo8ibutzLnos",
};

async function readAccount({ papi, chain, pallet }) {
  const palletId = await papi.constants?.[pallet]?.PalletId?.();
  const account = u8aConcat(
    "modl",
    palletId || TREASURY_DEFAULT_PALLET_ID,
    EMPTY_U8A_32,
  ).subarray(0, 32);
  return isEvmChain() ? account : encodeAddressToChain(account, chain);
}

function useTreasuryAccountState(papi) {
  const chain = useChain();
  const pallet = useTreasuryPapiPallet();
  const source = useMemo(
    () => ({ papi, chain, pallet }),
    [papi, chain, pallet],
  );
  const fixed = fixedAccounts[chain];
  const account = useTreasuryQuery(papi && !fixed ? source : null, readAccount);

  return {
    source,
    treasuryAccount: fixed ?? account?.value,
    isLoading: !fixed && !account,
  };
}

export function useTreasuryAccountWithPapi(papi) {
  return useTreasuryAccountState(papi).treasuryAccount;
}

async function readFree({ papi, chain, treasuryAccount }) {
  if ([Chains.kintsugi, Chains.interlay].includes(chain)) {
    const token = chain === Chains.kintsugi ? Kintsugi.ticker : Interlay.ticker;
    const account = await papi.query.Tokens.Accounts.getValue(treasuryAccount, {
      type: "Token",
      value: { type: token },
    });
    return account?.free?.toString() ?? "0";
  }

  const account = await papi.query.System.Account.getValue(treasuryAccount);
  return account?.data?.free?.toString() ?? "0";
}

export default function useTreasuryFreeWithPapi(papi) {
  const {
    source,
    treasuryAccount,
    isLoading: isAccountLoading,
  } = useTreasuryAccountState(papi);
  const balanceSource = useMemo(
    () =>
      source.papi && treasuryAccount ? { ...source, treasuryAccount } : null,
    [source, treasuryAccount],
  );
  const balance = useTreasuryQuery(balanceSource, readFree);
  const isLoading =
    !papi || isAccountLoading || (!!treasuryAccount && !balance);

  return {
    // Keep a failed read distinct from a confirmed zero balance.
    free: isLoading ? 0 : balance?.value ?? null,
    treasuryAccount,
    isLoading,
  };
}
