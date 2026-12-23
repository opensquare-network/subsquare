import { useState } from "react";
import { useReferendumProposal } from "next-common/context/referendumProposal";
import { NewPreimageButton, NewProposalFromPreimageButton } from "./common";
import { useNewPreimageForm } from "next-common/components/preImages/newPreimagePopup";
import { useStepContainer } from "next-common/context/stepContainer";
import CircleStepper from "next-common/components/step";
import { useTxSubmissionButton } from "next-common/components/common/tx/txSubmissionButton";
import { useNewProposalInnerPopupContent } from "../newProposalPopup";
import { usePopupOnClose } from "next-common/context/popup";
import SigningTip from "next-common/components/summary/newProposalQuickStart/common/signingTip";
import PreviousButton from "./previousButton";

const useCreatePrimage = () => {
  const {
    encodedHash,
    encodedLength,
    notePreimageTx,
    component: newPreimageForm,
  } = useNewPreimageForm();
  const [preimage, setPreimage] = useState(null);
  const { isLoading, component } = useTxSubmissionButton({
    loadingText: "Submit",
    getTxFunc: () => notePreimageTx,
    disabled: !notePreimageTx,
    onInBlock: () => {
      setPreimage({
        encodedHash,
        encodedLength,
      });
    },
  });
  return {
    canSubmit: !!notePreimageTx,
    isLoading,
    preimageData: preimage,
    form: newPreimageForm,
    button: component,
    clearPreimageData: () => setPreimage(null),
  };
};

const useCreateProposal = ({
  track,
  preimageHash,
  preimageLength,
  submissionOnly = false,
}) => {
  const onClose = usePopupOnClose();
  const { getTxFunc, disabled, onInBlock, component } =
    useNewProposalInnerPopupContent({
      track,
      preimageHash,
      preimageLength,
      submissionOnly,
    });
  const { isLoading, component: button } = useTxSubmissionButton({
    loadingText: "Submit",
    getTxFunc,
    disabled,
    onInBlock,
    onSubmitted: onClose,
  });

  return {
    disabled,
    isLoading,
    form: component,
    button: button,
  };
};

function NewPreimageContent() {
  const { period } = useReferendumProposal();
  const { goBack } = useStepContainer();
  const { isLoading, preimageData, form, button, clearPreimageData } =
    useCreatePrimage();
  const {
    isLoading: proposalLoading,
    form: proposalForm,
    button: proposalButton,
  } = useCreateProposal({
    track: period,
    preimageHash: preimageData?.encodedHash,
    preimageLength: preimageData?.encodedLength,
  });
  return (
    <>
      <CircleStepper
        steps={[
          {
            id: "templateSelect",
            label: "Template Select",
          },
          { id: "newPreimage", label: "New Preimage" },
          { id: "newReferendum", label: "New Referendum" },
        ]}
        currentStep={!preimageData ? 1 : 2}
        loading={isLoading || proposalLoading}
      />
      {!preimageData ? form : proposalForm}
      <SigningTip />
      <div className="flex justify-between">
        <PreviousButton
          isLoading={proposalLoading || isLoading}
          onClick={() => {
            preimageData ? clearPreimageData() : goBack();
          }}
        />
        {!preimageData ? button : proposalButton}
      </div>
    </>
  );
}

const NewProposalContent = () => {
  const { period } = useReferendumProposal();
  const { goBack } = useStepContainer();
  const {
    isLoading: proposalLoading,
    form: proposalForm,
    button: proposalButton,
  } = useCreateProposal({
    track: period,
    submissionOnly: true,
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
        loading={proposalLoading}
      />
      {proposalForm}
      <SigningTip />
      <div className="flex justify-between">
        <PreviousButton isLoading={proposalLoading} onClick={goBack} />
        {proposalButton}
      </div>
    </>
  );
};

export default function CreateFormPreImage() {
  const { goNext } = useStepContainer();
  return (
    <div className="flex flex-col gap-[12px]">
      <h6 className="text-textPrimary text14Bold ">Create from a Preimage</h6>
      <NewPreimageButton
        onClick={() => {
          goNext({
            title: "New Preimage",
            component: NewPreimageContent,
          });
        }}
      />
      <NewProposalFromPreimageButton
        onClick={() => {
          goNext({
            title: "I Already Have a Preimage",
            component: NewProposalContent,
          });
        }}
      />
    </div>
  );
}
