import { ExtrinsicFieldWithLoading } from "next-common/components/popup/fields/extrinsicField";
import { useCallback } from "react";
import useMultisigExtrinsic from "../../useMultisigExtrinsic";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import CallHash from "./callHash";
import { useTimepoint } from "./useTimepoint";
import ProposalCheckMessage from "./proposalCheckMessage";
import PreviousButton from "next-common/components/summary/newProposalButton/previousButton";
import { useStepContainer } from "next-common/context/stepContainer";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";

const defaultSectionName = "system";
const defaultMethodName = "setCode";

export default function ProposeWithExtrinsic() {
  const { extrinsic, callHash, setExtrinsic } = useMultisigExtrinsic();
  const { goBack } = useStepContainer();

  const check = useTimepoint(callHash);
  const { canPropose } = check;
  const getTxFunc = useCallback(
    () => (canPropose ? extrinsic : undefined),
    [canPropose, extrinsic],
  );

  return (
    <div className="flex flex-col gap-[16px]">
      <div className="flex flex-col space-y-4">
        <ExtrinsicFieldWithLoading
          label="Propose"
          defaultSectionName={defaultSectionName}
          defaultMethodName={defaultMethodName}
          setValue={setExtrinsic}
        />
        <CallHash callHash={callHash} />
        <ProposalCheckMessage {...check} />
      </div>
      <AdvanceSettings>
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <div className="flex justify-between">
        <PreviousButton onClick={goBack} />
        <TxSubmissionButton
          disabled={!canPropose}
          title="Propose"
          getTxFunc={getTxFunc}
        />
      </div>
    </div>
  );
}
