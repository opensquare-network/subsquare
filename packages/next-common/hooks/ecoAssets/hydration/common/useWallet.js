import useAllAssets from "./useAllAssets";
import useAccountBalance, { useAccountAssetsMap } from "./useAccountBalance";

export default function useWallet(address) {
  const catalog = useAllAssets();
  const { balances, ...status } = useAccountBalance(
    address,
    catalog.allAssets,
    catalog.loading,
  );
  const account = useAccountAssetsMap(balances);
  return { catalog, account, ...status };
}

export function getWalletError(
  { catalog, failedAssets, retry },
  include = () => true,
) {
  if (catalog.error) return { error: catalog.error, retry: catalog.retry };
  const missing = failedAssets?.filter(include);
  if (missing?.length) {
    return {
      error: "Unable to load all Hydration balances.",
      retry: () => retry(missing),
    };
  }
}
