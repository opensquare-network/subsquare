import { useEffect, useState } from "react";

import { normalizeAssetMetadataEntries } from "next-common/services/assets/entries";

export default function useQueryAllAssetMetadata(api) {
  const [allMetadata, setAllMetadata] = useState();

  useEffect(() => {
    if (!api || !api.query?.assets?.metadata) {
      return;
    }

    api.query.assets.metadata.entries().then((entries) => {
      setAllMetadata(normalizeAssetMetadataEntries(entries));
    });
  }, [api]);

  return allMetadata;
}
