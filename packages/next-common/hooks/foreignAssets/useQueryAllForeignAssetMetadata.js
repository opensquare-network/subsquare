import { useEffect, useState } from "react";
import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import { normalizeForeignAssetMetadataEntries } from "next-common/services/foreignAssets/entries";

export default function useQueryAllForeignAssetMetadata() {
  const api = useAssetHubApi();
  const [allMetadata, setAllMetadata] = useState();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!api?.query?.foreignAssets?.metadata) return;
    setLoading(true);
    api.query.foreignAssets.metadata.entries().then((entries) => {
      try {
        setAllMetadata(normalizeForeignAssetMetadataEntries(entries));
      } finally {
        setLoading(false);
      }
    });
  }, [api]);

  return { data: allMetadata, loading };
}
