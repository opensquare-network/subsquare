import {
  BorderedRow,
  Value,
} from "next-common/components/referenda/tally/styled";
import NayIcon from "next-common/assets/imgs/icons/nay.svg";
import React from "react";
import { useFellowshipVotesContext } from "next-common/context/collectives/fellowshipVotesContext";
import LoadingCount from "./loadingCount";

export default function Nay({ value = 0 }) {
  const { votes } = useFellowshipVotesContext();

  return (
    <BorderedRow>
      <LoadingCount count={votes.allNay.length}>
        <NayIcon />
        Nay
      </LoadingCount>
      <Value>{value}</Value>
    </BorderedRow>
  );
}
