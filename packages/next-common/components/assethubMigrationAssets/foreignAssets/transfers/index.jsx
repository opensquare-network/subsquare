import React from "react";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import { MapDataList } from "next-common/components/dataList";
import ScrollerX from "next-common/components/styled/containers/scrollerX";
import useForeignAssetTransfers from "next-common/hooks/foreignAssets/useForeignAssetTransfers";
import useTransferPage from "../../transferHistory/useTransferPage";
import { useUser } from "next-common/context/user";
import { useForeignAssetTransfersColumnsDef } from "./columns/index";

function ForeignTransferPage({ address }) {
  const columnsDef = useForeignAssetTransfersColumnsDef();
  const { listProps, pagination } = useTransferPage(
    address,
    useForeignAssetTransfers,
  );

  return (
    <SecondaryCard>
      <ScrollerX>
        <MapDataList columnsDef={columnsDef} {...listProps} />
      </ScrollerX>
      {pagination}
    </SecondaryCard>
  );
}

export default function ForeignAssetsTransfersTable({ address }) {
  const user = useUser();
  const targetAddress = address || user?.address;
  return <ForeignTransferPage key={targetAddress} address={targetAddress} />;
}
