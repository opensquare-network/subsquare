import { useMemo } from "react";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";

async function readBalance({ api, account, asset }) {
  if (asset.type === "native") {
    const info = await api.query.system.account(account);
    return info.toJSON().data.free;
  }

  const record =
    asset.type === "foreignAsset"
      ? await api.query.foreignAssets.account(asset.multiLocation, account)
      : await api.query.assets.account(asset.id, account);
  const info = record.toJSON();
  // A missing asset account has zero balance. A failed read is unavailable.
  return info === null ? 0 : info.balance;
}

export default function useTreasuryAccountBalance(api, account, asset) {
  const source = useMemo(
    () => (api && account && asset ? { api, account, asset } : null),
    [api, account, asset],
  );
  const result = useTreasuryQuery(source, readBalance);
  const loading = !!asset && (!api || (!!account && !result));
  return {
    balance: loading ? 0 : result?.value ?? null,
    decimals: asset?.decimals ?? 0,
    loading,
  };
}
