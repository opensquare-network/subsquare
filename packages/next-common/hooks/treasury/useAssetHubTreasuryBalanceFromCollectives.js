import { StatemintFellowShipTreasuryAccount } from "next-common/utils/treasury/assetHub";
import { useAssetHubAssetBalance } from "./useAssetHubTreasuryBalance";

// Fellowship proposals originate on Collectives, but the funds are on Asset Hub.
export default function useAssetHubTreasuryBalanceFromCollectives(symbol) {
  return useAssetHubAssetBalance(StatemintFellowShipTreasuryAccount, symbol);
}
