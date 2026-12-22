import useAllAssets from "./useAllAssets";
import useAccountBalance, { useAccountAssetsMap } from "./useAccountBalance";

export default function useWallet(address) {
  const catalog = useAllAssets();
  const { balances, isLoading } = useAccountBalance(
    address,
    catalog.allAssets,
    catalog.loading,
  );
  const account = useAccountAssetsMap(balances, isLoading);
  return { catalog, account, isLoading };
}
