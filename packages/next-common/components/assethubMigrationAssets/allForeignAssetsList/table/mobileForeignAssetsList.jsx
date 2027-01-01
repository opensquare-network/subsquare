import React from "react";
import ScrollerX from "next-common/components/styled/containers/scrollerX";
import { MapDataList } from "next-common/components/dataList";
import { mobileColumns } from "./columns";
import { useAllForeignAssetsContext } from "next-common/context/foreignAssets/allForeignAssets";

export default function MobileForeignAssetsList({ assets, searching }) {
  const { loading } = useAllForeignAssetsContext();

  return (
    <ScrollerX>
      <MapDataList
        columnsDef={mobileColumns}
        data={assets}
        loading={loading}
        noDataText={searching ? "No results found" : "No foreign assets found"}
      />
    </ScrollerX>
  );
}
