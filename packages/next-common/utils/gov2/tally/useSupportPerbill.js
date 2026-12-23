import useReferendaIssuance from "../../../hooks/referenda/useReferendaIssuance";
import calcPerbill from "../../math/calcPerbill";

// support/issuance perbill value
export default function useSupportPerbill(tally) {
  const issuance = useReferendaIssuance();
  return calcPerbill(tally?.support, issuance);
}
