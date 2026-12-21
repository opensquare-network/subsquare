import { useContextApi } from "next-common/context/api";
import { useEffect, useState } from "react";
import { normalizeAssetDetailEntries } from "next-common/services/assets/entries";

export default function useQueryAllAssetDetail() {
  const api = useContextApi();
  const [allDetail, setAllDetail] = useState();

  useEffect(() => {
    if (!api) {
      return;
    }

    api.query.assets.asset.entries().then((entries) => {
      setAllDetail(normalizeAssetDetailEntries(entries));
    });
  }, [api]);

  return allDetail;
}
