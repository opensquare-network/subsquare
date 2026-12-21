import { useEffect, useState } from "react";
import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import { normalizeForeignAssetDetailEntries } from "next-common/services/foreignAssets/entries";

export default function useQueryAllForeignAssetDetail() {
  const api = useAssetHubApi();
  const [allDetail, setAllDetail] = useState();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!api?.query?.foreignAssets?.asset) return;
    setLoading(true);
    api.query.foreignAssets.asset.entries().then((entries) => {
      try {
        setAllDetail(normalizeForeignAssetDetailEntries(entries));
      } finally {
        setLoading(false);
      }
    });
  }, [api]);

  return { data: allDetail, loading };
}
