import { useCallback } from "react";
import { useContextApi } from "next-common/context/api";
import {
  OpenGovProposalProvider,
  useReferendumProposal,
} from "next-common/context/referendumProposal";
import { useStepContainer } from "next-common/context/stepContainer";
import useReferendumSubmission from "next-common/hooks/useReferendumSubmission";
import { usePopupParams } from "next-common/components/popupWithSigner/context";
import SignerPopupWrapper from "next-common/components/popupWithSigner/signerPopupWrapper";
import SignerWithBalance from "next-common/components/signerPopup/signerWithBalance";
import Popup from "next-common/components/popup/wrapper/Popup";
import useReferendumIndexField from "next-common/components/preImages/createPreimagePopup/fields/useReferendumIndexField";
import TxSubmissionButton, {
  useTxSubmissionButton,
} from "next-common/components/common/tx/txSubmissionButton";
import EstimatedGas from "next-common/components/estimatedGas";
import CircleStepper from "next-common/components/step";
import PreviousButton from "../../newProposalButton/previousButton";
import SubmissionDeposit from "../../newProposalPopup/submissionDeposit";
import useTrackField from "./useTrackField";
import useEnactmentBlocksField from "./useEnactmentBlocksField";
import AdvanceSettings from "./advanceSettings";
import SigningTip from "./signingTip";

const actions = {
  cancel: { title: "Cancel a referendum", role: "canceller" },
  kill: { title: "Kill a referendum", role: "killer" },
};

function useReferendumAction(action, defaultReferendumIndex) {
  const api = useContextApi();
  const { tracks } = useReferendumProposal();
  const { value: referendumIndex, component: referendumIndexField } =
    useReferendumIndexField({ defaultReferendumIndex });
  const { role } = actions[action];
  const defaultTrack = tracks?.find(
    (item) => item.name === `referendum_${role}`,
  );
  const { value: trackId, component: trackField } = useTrackField(
    defaultTrack?.id,
  );
  const { value: enactment, component: enactmentField } =
    useEnactmentBlocksField(trackId);
  const { proposalOrigin, pallet, onInBlock } =
    useReferendumSubmission(trackId);

  const getTxFunc = useCallback(async () => {
    if (!api || !proposalOrigin) {
      return;
    }
    const proposal = api.tx[pallet][action](referendumIndex);
    return api.tx[pallet].submit(
      proposalOrigin,
      { Inline: proposal.method.toHex() },
      enactment,
    );
  }, [api, pallet, action, referendumIndex, proposalOrigin, enactment]);

  const fields = (
    <>
      {referendumIndexField}
      {trackField}
      <AdvanceSettings>
        {enactmentField}
        <SubmissionDeposit />
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
    </>
  );
  return { fields, getTxFunc, onInBlock, disabled: !proposalOrigin };
}

function ReferendumActionInnerPopup({ action, referendumIndex }) {
  const { onClose } = usePopupParams();
  const { fields, getTxFunc, onInBlock, disabled } = useReferendumAction(
    action,
    referendumIndex,
  );
  return (
    <Popup title={actions[action].title} onClose={onClose}>
      <SignerWithBalance supportedMultisig={false} />
      {fields}
      <div className="flex justify-end">
        <TxSubmissionButton
          disabled={disabled}
          getTxFunc={getTxFunc}
          onInBlock={onInBlock}
        />
      </div>
    </Popup>
  );
}

export function ReferendumActionPopup({ action, referendumIndex, onClose }) {
  return (
    <OpenGovProposalProvider>
      <SignerPopupWrapper onClose={onClose}>
        <ReferendumActionInnerPopup
          action={action}
          referendumIndex={referendumIndex}
        />
      </SignerPopupWrapper>
    </OpenGovProposalProvider>
  );
}

export function ReferendumActionQuickStart({ action }) {
  const { fields, getTxFunc, onInBlock, disabled } =
    useReferendumAction(action);
  const { goBack } = useStepContainer();
  const { isLoading, component: submitButton } = useTxSubmissionButton({
    loadingText: "Submit",
    disabled,
    getTxFunc,
    onInBlock,
  });

  return (
    <>
      <CircleStepper
        steps={[
          { id: "templateSelect", label: "Template Select" },
          { id: "newReferendum", label: "New Referendum" },
        ]}
        currentStep={1}
        loading={isLoading}
      />
      <SignerWithBalance showTransferable supportedMultisig={false} />
      {fields}
      <SigningTip />
      <div className="flex justify-between">
        <PreviousButton isLoading={isLoading} onClick={goBack} />
        {submitButton}
      </div>
    </>
  );
}
