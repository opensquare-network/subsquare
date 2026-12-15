import React from "react";
import { tipDetailConfig } from "next-common/utils/treasury/tip/detailConfig";
import { NoticeWrapper } from "../../../styled/containers/titleContainer";
import TreasuryCountDown from "../../../treasury/common/countdown";
import { useContextApi } from "next-common/context/api";

export default function CloseCountDown({ closes }) {
  const api = useContextApi();
  const tipCountdownBlockNum =
    api?.consts?.[tipDetailConfig.pallet]?.tipCountdown?.toNumber();
  if (closes == null || !tipCountdownBlockNum) {
    return null;
  }

  const startHeight = closes - tipCountdownBlockNum;
  return (
    <NoticeWrapper>
      <TreasuryCountDown
        startHeight={startHeight}
        targetHeight={closes}
        prefix="Closable"
      />
    </NoticeWrapper>
  );
}
