import {
  OpenGovProposalProvider,
  useReferendumProposal,
} from "next-common/context/referendumProposal";
import useReferendumSubmission from "next-common/hooks/useReferendumSubmission";
import { usePopupParams } from "next-common/components/popupWithSigner/context";
import SignerWithBalance from "next-common/components/signerPopup/signerWithBalance";
import Popup from "next-common/components/popup/wrapper/Popup";
import useReferendumIndexField from "next-common/components/preImages/createPreimagePopup/fields/useReferendumIndexField";
import useTrackField from "../common/useTrackField";
import useEnactmentBlocksField from "../common/useEnactmentBlocksField";
import AdvanceSettings from "../common/advanceSettings";
import SubmissionDeposit from "../../newProposalPopup/submissionDeposit";
import SignerPopupWrapper from "next-common/components/popupWithSigner/signerPopupWrapper";
import { useCallback } from "react";
import { useContextApi } from "next-common/context/api";
import TxSubmissionButton, {
  useTxSubmissionButton,
} from "next-common/components/common/tx/txSubmissionButton";
import { useStepContainer } from "next-common/context/stepContainer";
import CircleStepper from "next-common/components/step";
import SigningTip from "../common/signingTip";
import PreviousButton from "../../newProposalButton/previousButton";
import EstimatedGas from "next-common/components/estimatedGas";

function useReferendumCancellerTrackID() {
  const { tracks } = useReferendumProposal();
  const track = tracks.find((item) => item.name === "referendum_canceller");
  if (!track) {
    throw new Error("Referendum canceller track not found");
  }
  return track.id;
}

export function CancelReferendumInnerPopup({
  referendumIndex: defaultReferendumIndex,
}) {
  const api = useContextApi();
  const { onClose } = usePopupParams();
  const { value: referendumIndex, component: referendumIndexField } =
    useReferendumIndexField({ defaultReferendumIndex });
  const referendumCancellerTrackId = useReferendumCancellerTrackID();
  const { value: trackId, component: trackField } = useTrackField(
    referendumCancellerTrackId,
  );
  const { value: enactment, component: enactmentField } =
    useEnactmentBlocksField(trackId);
  const { proposalOrigin, pallet, onInBlock } =
    useReferendumSubmission(trackId);

  const getTxFunc = useCallback(async () => {
    if (!api) {
      return;
    }

    const proposal = api.tx[pallet].cancel(referendumIndex);
    return api.tx[pallet].submit(
      proposalOrigin,
      { Inline: proposal.method.toHex() },
      enactment,
    );
  }, [api, pallet, referendumIndex, proposalOrigin, enactment]);

  return (
    <Popup title="Cancel a referendum" onClose={onClose}>
      <SignerWithBalance supportedMultisig={false} />
      {referendumIndexField}
      {trackField}
      <AdvanceSettings>
        {enactmentField}
        <SubmissionDeposit />
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <div className="flex justify-end">
        <TxSubmissionButton getTxFunc={getTxFunc} onInBlock={onInBlock} />
      </div>
    </Popup>
  );
}

export default function CancelReferendumPopup({ referendumIndex, onClose }) {
  return (
    <OpenGovProposalProvider>
      <SignerPopupWrapper onClose={onClose}>
        <CancelReferendumInnerPopup referendumIndex={referendumIndex} />;
      </SignerPopupWrapper>
    </OpenGovProposalProvider>
  );
}

export function CancelReferendumInnerPopupContent() {
  const api = useContextApi();
  const { value: referendumIndex, component: referendumIndexField } =
    useReferendumIndexField({});
  const referendumCancellerTrackId = useReferendumCancellerTrackID();
  const { value: trackId, component: trackField } = useTrackField(
    referendumCancellerTrackId,
  );
  const { value: enactment, component: enactmentField } =
    useEnactmentBlocksField(trackId);
  const { proposalOrigin, pallet, onInBlock } =
    useReferendumSubmission(trackId);

  const getTxFunc = useCallback(async () => {
    if (!api) {
      return;
    }

    const proposal = api.tx[pallet].cancel(referendumIndex);
    return api.tx[pallet].submit(
      proposalOrigin,
      { Inline: proposal.method.toHex() },
      enactment,
    );
  }, [api, pallet, referendumIndex, proposalOrigin, enactment]);
  const { goBack } = useStepContainer();
  const { isLoading, component: submitButton } = useTxSubmissionButton({
    loadingText: "Submit",
    getTxFunc,
    onInBlock,
  });

  return (
    <>
      <CircleStepper
        steps={[
          {
            id: "templateSelect",
            label: "Template Select",
          },
          { id: "newReferendum", label: "New Referendum" },
        ]}
        currentStep={1}
        loading={isLoading}
      />
      <SignerWithBalance showTransferable supportedMultisig={false} />
      {referendumIndexField}
      {trackField}
      <AdvanceSettings>
        {enactmentField}
        <SubmissionDeposit />
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <SigningTip />
      <div className="flex justify-between">
        <PreviousButton isLoading={isLoading} onClick={goBack} />
        {submitButton}
      </div>
    </>
  );
}
