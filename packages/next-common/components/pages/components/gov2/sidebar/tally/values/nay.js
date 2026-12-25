import { useReferendaVotes } from "next-common/context/referenda/votes";
import NayIcon from "next-common/assets/imgs/icons/nay.svg";
import LoadingCount from "./loadingCount";
import SymbolValue from "./symbolValue";
import { BorderedRow } from "next-common/components/referenda/tally/styled";

export default function Nay({ value = 0 }) {
  const { flatVotes } = useReferendaVotes();

  return (
    <BorderedRow>
      <LoadingCount count={flatVotes.allNay.length}>
        <NayIcon />
        Nay
      </LoadingCount>
      <SymbolValue value={value} />
    </BorderedRow>
  );
}
