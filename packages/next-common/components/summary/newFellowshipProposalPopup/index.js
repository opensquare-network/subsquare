import {
  proposerRequired,
  useSignerProposer,
} from "next-common/hooks/fellowship/useFellowshipProposer";
import useReferendumSubmission from "next-common/hooks/useReferendumSubmission";
import { useCallback, useState } from "react";
import { isNil } from "lodash-es";
import { isValidPreimageHash } from "next-common/utils";
import usePreimageLengthInput from "../newProposalPopup/usePreimageLengthInput";
import SubmissionDeposit from "../newProposalPopup/submissionDeposit";
import PreimageField from "../newProposalPopup/preimageField";
import EnactmentBlocks from "../newProposalPopup/enactmentBlocks";
import DetailedTrack from "next-common/components/popup/fields/detailedTrackField";
import { usePopupParams } from "next-common/components/popupWithSigner/context";
import SignerWithBalance from "next-common/components/signerPopup/signerWithBalance";
import { useContextApi } from "next-common/context/api";
import Popup from "next-common/components/popup/wrapper/Popup";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";

export function NewFellowshipProposalInnerPopup({
  track: _track,
  preimageHash: _preimageHash,
  preimageLength: _preimageLength,
}) {
  const { onClose } = usePopupParams();
  const api = useContextApi();

  const [enactment, setEnactment] = useState();
  const [preimageHash, setPreimageHash] = useState(_preimageHash || "");
  const [preimageLength, setPreimageLength] = usePreimageLengthInput(
    preimageHash,
    _preimageHash,
    _preimageLength,
  );

  const [trackId, setTrackId] = useState(_track?.id);
  const { proposalOrigin, pallet, onInBlock } =
    useReferendumSubmission(trackId);
  const { enabled, canSubmit } = useSignerProposer();
  const blocked = enabled && !canSubmit;
  const disabled =
    blocked ||
    !proposalOrigin ||
    isNil(enactment) ||
    !preimageHash ||
    !isValidPreimageHash(preimageHash) ||
    !preimageLength;

  const getTxFunc = useCallback(() => {
    if (blocked || !api || !proposalOrigin) {
      return;
    }

    return api.tx[pallet].submit(
      proposalOrigin,
      {
        Lookup: {
          hash: preimageHash,
          len: parseInt(preimageLength),
        },
      },
      enactment,
    );
  }, [
    blocked,
    api,
    proposalOrigin,
    pallet,
    preimageHash,
    preimageLength,
    enactment,
  ]);

  return (
    <Popup title="New Proposal" onClose={onClose}>
      <SignerWithBalance supportedMultisig={false} />
      <DetailedTrack trackId={trackId} setTrackId={setTrackId} />
      <PreimageField
        preimageHash={preimageHash}
        preimageLength={preimageLength}
        setPreimageHash={setPreimageHash}
        setPreimageLength={setPreimageLength}
      />
      <AdvanceSettings>
        <EnactmentBlocks setEnactment={setEnactment} />
        <SubmissionDeposit />
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      {blocked && (
        <div className="text14Medium text-red500">{proposerRequired}</div>
      )}
      <TxSubmissionButton
        getTxFunc={getTxFunc}
        disabled={disabled}
        onInBlock={onInBlock}
      />
    </Popup>
  );
}
