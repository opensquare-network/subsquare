import TreasuryRequestingValue from "next-common/components/treasuryRequestingValue";
import useTreasuryRequesting from "next-common/hooks/useTreasuryRequesting";
import Prompt from "./prompt";

export default function RequestingPrompt({ onClose, confirmingCount }) {
  const { confirmingValuation } = useTreasuryRequesting();

  let requesting = null;

  if (confirmingValuation.knownValue?.gt(0)) {
    requesting = (
      <>
        <span>,&nbsp;</span>
        <span>requesting&nbsp;</span>
        <TreasuryRequestingValue valuation={confirmingValuation} />
      </>
    );
  }

  return (
    <Prompt
      onClose={onClose}
      confirmingCount={confirmingCount}
      requesting={requesting}
    />
  );
}
