import {
  proposerRequired,
  useSignerProposer,
} from "next-common/hooks/fellowship/useFellowshipProposer";
import Tooltip from "next-common/components/tooltip";
import CreateProposalSubmitButton from "./createProposalSubmitButton";

export default function FellowshipSubmitButton({ disabled, ...props }) {
  const { canSubmit } = useSignerProposer();
  if (canSubmit) {
    return <CreateProposalSubmitButton {...props} disabled={disabled} />;
  }

  return (
    <Tooltip content={proposerRequired}>
      <CreateProposalSubmitButton {...props} disabled />
    </Tooltip>
  );
}
