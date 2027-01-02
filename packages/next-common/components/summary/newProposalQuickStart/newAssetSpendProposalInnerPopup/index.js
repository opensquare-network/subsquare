import FellowshipSubmitButton from "../common/fellowshipSubmitButton";
import { usePopupParams } from "next-common/components/popupWithSigner/context";
import SignerWithBalance from "next-common/components/signerPopup/signerWithBalance";
import AdvanceSettings from "../common/advanceSettings";
import Popup from "next-common/components/popup/wrapper/Popup";
import useAddressComboField from "next-common/components/preImages/createPreimagePopup/fields/useAddressComboField";
import useEnactmentBlocksField from "../common/useEnactmentBlocksField";
import useAutoSelectTreasuryTrackField, {
  AutoSelectTreasuryTrackErrors,
} from "../common/useAutoSelectTreasuryTrackField";
import useValidFromField from "next-common/components/preImages/createPreimagePopup/fields/useValidFromField";
import useBalanceField from "next-common/components/preImages/createPreimagePopup/fields/useBalanceField";
import { useReferendumProposal } from "next-common/context/referendumProposal";
import SubmissionDeposit from "../../newProposalPopup/submissionDeposit";
import { useAssetHubNativeTreasuryNotePreimageTx } from "next-common/components/preImages/createPreimagePopup/templates/newFellowshipTreasuryProposalPopup";
import { useChain } from "next-common/context/chain";
import { isCollectivesChain } from "next-common/utils/chain";
import ErrorMessage from "next-common/components/styled/errorMessage";

export function NewAssetSpendProposalInnerPopup() {
  const { defaultTrackId } = useReferendumProposal();
  const chain = useChain();
  const { onClose } = usePopupParams();
  const { value: inputBalance, component: balanceField } = useBalanceField();
  const { value: beneficiary, component: beneficiaryField } =
    useAddressComboField();
  const {
    value: trackId,
    component: trackField,
    error,
  } = useAutoSelectTreasuryTrackField(inputBalance, defaultTrackId);
  const { value: enactment, component: enactmentField } =
    useEnactmentBlocksField(trackId);
  const { value: validFrom, component: validFromField } = useValidFromField();

  const { encodedHash, encodedLength, notePreimageTx } =
    useAssetHubNativeTreasuryNotePreimageTx(
      inputBalance,
      beneficiary,
      validFrom,
    );

  const overMax =
    isCollectivesChain(chain) &&
    error === AutoSelectTreasuryTrackErrors.OverMax;

  return (
    <Popup title="Create Treasury Proposal" onClose={onClose}>
      <SignerWithBalance supportedMultisig={false} />
      {balanceField}
      <div className="flex flex-col gap-[8px]">{beneficiaryField}</div>
      {trackField}
      <AdvanceSettings>
        {validFromField}
        {enactmentField}
        <SubmissionDeposit />
      </AdvanceSettings>
      {overMax && (
        <ErrorMessage>
          Over the maximum value fellowship referenda can approve.
        </ErrorMessage>
      )}
      <div className="flex justify-end">
        <FellowshipSubmitButton
          trackId={trackId}
          enactment={enactment}
          encodedHash={encodedHash}
          encodedLength={encodedLength}
          notePreimageTx={notePreimageTx}
          disabled={overMax}
        />
      </div>
    </Popup>
  );
}
