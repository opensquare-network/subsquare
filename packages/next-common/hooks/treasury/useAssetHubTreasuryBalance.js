import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import { useChain } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";
import {
  getAssetBySymbol,
  StatemintTreasuryAccount,
} from "next-common/utils/treasury/assetHub";
import useTreasuryAccountBalance from "./useTreasuryAccountBalance";

export * from "next-common/utils/treasury/assetHub";

export default function useAssetHubTreasuryBalance(symbol) {
  const chain = useChain();
  const account = chain === Chains.polkadot ? StatemintTreasuryAccount : null;
  return useAssetHubAssetBalance(account, symbol);
}

export function useAssetHubAssetBalance(account, symbol) {
  const api = useAssetHubApi();
  return useTreasuryAccountBalance(api, account, getAssetBySymbol(symbol));
}
