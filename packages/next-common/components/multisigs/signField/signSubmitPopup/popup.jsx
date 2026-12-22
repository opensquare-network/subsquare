import { useCallback } from "react";
import { useContextApi } from "next-common/context/api";
import SignerPopupWrapper from "next-common/components/popupWithSigner/signerPopupWrapper";
import SignerWithBalance from "next-common/components/signerPopup/signerWithBalance";
import Popup from "next-common/components/popup/wrapper/Popup";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useWeight from "next-common/utils/hooks/common/useWeight";
import { useChainSettings } from "next-common/context/chain";
import PopupPropose from "./propose";
import { sortAddresses } from "@polkadot/util-crypto";
import { isSameAddress } from "next-common/utils";
import MultisigSignProvider, { useMultisigSignContext } from "./context";
import { GreyPanel } from "next-common/components/styled/containers/greyPanel";
import { useMultisigListFetchFunc } from "../../actions/composeCallPopup/fetchMultisigList";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";

function SubmitPrompt() {
  return (
    <GreyPanel className="text14Medium text-textSecondary py-2.5 px-4 max-w-full">
      Approving this multisig will execute the call.
    </GreyPanel>
  );
}

export function SignSubmitInnerPopup({ onClose, multisig = {} }) {
  const api = useContextApi();
  const address = useRealAddress();
  const { threshold, signatories, when: maybeTimepoint } = multisig;
  const { call } = useMultisigSignContext();
  const { state, failed, retry } = useWeight(call);
  const { weight: maxWeight } = state;

  const { ss58Format } = useChainSettings();
  const fetchMultisigListFunc = useMultisigListFetchFunc();

  const canSubmit = !!(
    api?.tx?.multisig?.asMulti &&
    address &&
    call &&
    maxWeight != null &&
    signatories?.some((item) => isSameAddress(item, address))
  );

  const getTxFunc = useCallback(() => {
    if (!canSubmit) {
      return;
    }

    const otherSignatories = signatories.filter(
      (item) => !isSameAddress(item, address),
    );

    const encodedTimepoint = api.createType("Timepoint", maybeTimepoint);

    return api.tx.multisig?.asMulti(
      threshold,
      sortAddresses(otherSignatories, ss58Format),
      encodedTimepoint,
      call,
      maxWeight,
    );
  }, [
    api,
    address,
    threshold,
    signatories,
    ss58Format,
    maybeTimepoint,
    call,
    canSubmit,
    maxWeight,
  ]);

  return (
    <Popup title="Multisig" onClose={onClose} maskClosable={false}>
      <SignerWithBalance noSwitchSigner />
      <PopupPropose />
      {failed && (
        <button type="button" onClick={retry}>
          Retry weight estimate
        </button>
      )}
      <SubmitPrompt />
      <AdvanceSettings>
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <TxSubmissionButton
        disabled={!canSubmit}
        getTxFunc={getTxFunc}
        onFinalized={fetchMultisigListFunc}
      />
    </Popup>
  );
}

export default function SignSubmitPopup({ onClose, multisig = {} }) {
  return (
    <SignerPopupWrapper onClose={onClose}>
      <MultisigSignProvider multisig={multisig}>
        <SignSubmitInnerPopup onClose={onClose} multisig={multisig} />
      </MultisigSignProvider>
    </SignerPopupWrapper>
  );
}
