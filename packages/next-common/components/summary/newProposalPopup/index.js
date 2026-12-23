import useReferendumSubmission from "next-common/hooks/useReferendumSubmission";
import { useCallback, useEffect, useState } from "react";
import PreimageField from "./preimageField";
import EnactmentBlocks from "./enactmentBlocks";
import { isNil } from "lodash-es";
import SubmissionDeposit from "./submissionDeposit";
import { isValidPreimageHash } from "next-common/utils";
import usePreimageLength from "next-common/hooks/usePreimageLength";
import DetailedTrack from "next-common/components/popup/fields/detailedTrackField";
import SignerWithBalance from "next-common/components/signerPopup/signerWithBalance";
import { useContextApi } from "next-common/context/api";
import { usePopupParams } from "next-common/components/popupWithSigner/context";
import Popup from "next-common/components/popup/wrapper/Popup";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import AdvanceSettings from "../newProposalQuickStart/common/advanceSettings";
import { usePreimageWithHash } from "next-common/hooks/usePreimageHashes";
import CallTree from "next-common/components/proposal/callTree";
import Loading from "next-common/components/loading";
import InsufficientBalanceTips from "../newProposalQuickStart/common/insufficientBalanceTips";
import EstimatedGas from "next-common/components/estimatedGas";

export function NewProposalInnerPopup({
  track: _track,
  preimageHash: _preimageHash,
  preimageLength: _preimageLength,
}) {
  const api = useContextApi();
  const { onClose } = usePopupParams();

  const [trackId, setTrackId] = useState(_track?.id);
  const { track, proposalOrigin, pallet, onInBlock } =
    useReferendumSubmission(trackId);

  const [enactment, setEnactment] = useState();
  const [preimageHash, setPreimageHash] = useState(_preimageHash || "");
  const [preimageLength, setPreimageLength] = useState(_preimageLength || "");

  const disabled =
    isNil(trackId) ||
    isNil(enactment) ||
    !preimageHash ||
    !isValidPreimageHash(preimageHash) ||
    !preimageLength;

  const length = usePreimageLength(preimageHash);
  useEffect(() => {
    if (length) {
      setPreimageLength(length);
    }
  }, [length]);

  const getTxFunc = useCallback(() => {
    if (!api) {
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
  }, [api, pallet, proposalOrigin, preimageHash, preimageLength, enactment]);

  return (
    <Popup title="New Proposal" onClose={onClose}>
      <SignerWithBalance showTransferable supportedMultisig={false} />
      <DetailedTrack trackId={trackId} setTrackId={setTrackId} />
      <PreimageField
        preimageHash={preimageHash}
        preimageLength={preimageLength}
        setPreimageHash={setPreimageHash}
        setPreimageLength={setPreimageLength}
      />
      <AdvanceSettings>
        <EnactmentBlocks track={track} setEnactment={setEnactment} />
        <SubmissionDeposit />
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <TxSubmissionButton
        getTxFunc={getTxFunc}
        disabled={disabled}
        onInBlock={onInBlock}
      />
    </Popup>
  );
}
export function useNewProposalInnerPopupContent({
  track: _track,
  preimageHash: _preimageHash,
  preimageLength: _preimageLength,
  submissionOnly,
}) {
  const api = useContextApi();

  const [trackId, setTrackId] = useState(_track?.id);
  const { track, proposalOrigin, pallet, onInBlock } =
    useReferendumSubmission(trackId);

  const [enactment, setEnactment] = useState();
  const [preimageHash, setPreimageHash] = useState(_preimageHash || "");
  const [preimageLength, setPreimageLength] = useState(_preimageLength || "");
  const [info, loading] = usePreimageWithHash(preimageHash);

  useEffect(() => {
    setTrackId(_track?.id);
    setPreimageHash(_preimageHash);
    setPreimageLength(_preimageLength);
  }, [_track, _preimageHash, _preimageLength]);

  const disabled =
    isNil(trackId) ||
    isNil(enactment) ||
    !preimageHash ||
    !isValidPreimageHash(preimageHash) ||
    !preimageLength;

  const length = usePreimageLength(preimageHash);

  useEffect(() => {
    if (length) {
      setPreimageLength(length);
    }
  }, [length]);

  const getTxFunc = useCallback(() => {
    if (!api) {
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
  }, [api, pallet, proposalOrigin, preimageHash, preimageLength, enactment]);

  return {
    getTxFunc,
    disabled,
    onInBlock,
    component: (
      <>
        <SignerWithBalance showTransferable supportedMultisig={false} />
        <DetailedTrack trackId={trackId} setTrackId={setTrackId} />
        <PreimageField
          preimageHash={preimageHash}
          preimageLength={preimageLength}
          setPreimageHash={setPreimageHash}
          setPreimageLength={setPreimageLength}
        />
        {loading ? (
          <div className="flex justify-center py-[12px]">
            <Loading size={20} />
          </div>
        ) : info?.proposal ? (
          <CallTree call={info?.proposal} />
        ) : null}
        <AdvanceSettings>
          <EnactmentBlocks track={track} setEnactment={setEnactment} />
          <SubmissionDeposit />
          <EstimatedGas getTxFunc={getTxFunc} />
        </AdvanceSettings>
        <InsufficientBalanceTips
          byteLength={preimageLength}
          submissionOnly={submissionOnly}
        />
      </>
    ),
  };
}
