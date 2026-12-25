import { useReferendaVotes } from "next-common/context/referenda/votes";
import AyeIcon from "next-common/assets/imgs/icons/aye.svg";
import LoadingCount from "./loadingCount";
import SymbolValue from "./symbolValue";
import { BorderedRow } from "next-common/components/referenda/tally/styled";

export default function Aye({ value = 0 }) {
  const { flatVotes } = useReferendaVotes();

  return (
    <BorderedRow>
      <LoadingCount count={flatVotes.allAye.length}>
        <AyeIcon />
        Aye
      </LoadingCount>
      <SymbolValue value={value} />
    </BorderedRow>
  );
}
