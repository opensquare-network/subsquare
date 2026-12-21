import React from "react";
import { MapDataList } from "next-common/components/dataList";
import { useAssetsTransfersHistoryTokenColumn } from "./columns/token";
import { useAssetsTransfersHistoryIdColumn } from "./columns/id";
import { useAssetsTransfersHistoryFromColumn } from "./columns/from";
import { useAssetsTransfersHistoryToColumn } from "./columns/to";
import { useAssetsTransfersHistoryTimeAgeColumn } from "./columns/timeAge";
import { useAssetsTransfersHistoryAmountColumn } from "./columns/amount";
import useTransfersHistory from "next-common/utils/hooks/useTransfersHistory";
import useTransferPage from "./useTransferPage";

function useColumnsDef() {
  const tokenColumn = useAssetsTransfersHistoryTokenColumn();
  const idColumn = useAssetsTransfersHistoryIdColumn();
  const fromColumn = useAssetsTransfersHistoryFromColumn();
  const toColumn = useAssetsTransfersHistoryToColumn();
  const timeAgeColumn = useAssetsTransfersHistoryTimeAgeColumn();
  const amountColumn = useAssetsTransfersHistoryAmountColumn();

  return [
    tokenColumn,
    idColumn,
    fromColumn,
    toColumn,
    timeAgeColumn,
    amountColumn,
  ];
}

function TransferPage({ address }) {
  const columnsDef = useColumnsDef();
  const { listProps, pagination } = useTransferPage(
    address,
    useTransfersHistory,
  );

  return (
    <div>
      <MapDataList columnsDef={columnsDef} {...listProps} />
      {pagination}
    </div>
  );
}

export default function AssetsTransfersHistory({ address }) {
  return <TransferPage key={address} address={address} />;
}
