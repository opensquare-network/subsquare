import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import { useChain } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";
import { useEffect, useState } from "react";

import {
  getAssetBySymbol,
  StatemintTreasuryAccount,
} from "next-common/utils/treasury/assetHub";

export * from "next-common/utils/treasury/assetHub";

export default function useAssetHubTreasuryBalance(symbol) {
  const chain = useChain();

  const treasuryAccount =
    chain === Chains.polkadot ? StatemintTreasuryAccount : null;

  return useAssetHubAssetBalance(treasuryAccount, symbol);
}

export function useAssetHubAssetBalance(account, symbol) {
  const api = useAssetHubApi();

  const [balance, setBalance] = useState(0);
  const [decimals, setDecimals] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!api) {
      return;
    }

    if (!account) {
      return;
    }

    setLoading(true);

    const asset = getAssetBySymbol(symbol);
    if (!asset) {
      return;
    }

    setDecimals(asset.decimals);

    if (asset.type === "foreignAsset") {
      api.query.foreignAssets
        .account(asset.multiLocation, account)
        .then((data) => {
          const assetInfo = data?.toJSON();
          setBalance(assetInfo?.balance || 0);
          setLoading(false);
        })
        .catch(() => {
          setBalance(0);
          setLoading(false);
        });
      return;
    }

    api.query.assets.account(asset.id, account).then((data) => {
      const assetInfo = data?.toJSON();
      setBalance(assetInfo?.balance || 0);
      setLoading(false);
    });
  }, [api, account, symbol]);

  return {
    balance,
    decimals,
    loading,
  };
}
