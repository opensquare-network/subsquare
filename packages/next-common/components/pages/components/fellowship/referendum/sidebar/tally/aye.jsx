import {
  BorderedRow,
  Value,
} from "next-common/components/referenda/tally/styled";
import AyeIcon from "next-common/assets/imgs/icons/aye.svg";
import LoadingCount from "./loadingCount";
import React from "react";
import { useFellowshipVotesContext } from "next-common/context/collectives/fellowshipVotesContext";

export default function Aye({ value = 0 }) {
  const { votes } = useFellowshipVotesContext();

  return (
    <BorderedRow>
      <LoadingCount count={votes.allAye.length}>
        <AyeIcon />
        Aye
      </LoadingCount>
      <Value>{value}</Value>
    </BorderedRow>
  );
}
