import React, { useState } from "react";
import PopupWithSigner from "../../../popupWithSigner";
import VotingBalanceSigner from "next-common/components/popup/fields/votingBalanceSigner";
import DepositRequired from "./depositRequired";
import useDeposit from "./useDeposit";
import { isNil, noop } from "lodash-es";
import SecondPopupInputTimes from "./inputTimes";
import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { usePopupParams } from "next-common/components/popupWithSigner/context";
import { useContextApi } from "next-common/context/api";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import { useAddressVotingBalance } from "next-common/utils/hooks/useAddressVotingBalance";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";

function PopupContent() {
  const {
    proposalIndex,
    depositorUpperBound,
    depositRequired,
    onInBlock = noop,
  } = usePopupParams();
  const signerAccount = useSignerAccount();

  const [submitDisabled, setSubmitDisabled] = useState(false);
  const api = useContextApi();
  const query = useAddressVotingBalance(api, signerAccount?.realAddress);
  const { balance } = query;
  const {
    deposit,
    balanceInsufficient,
    isLoading: isCheckingDeposit,
  } = useDeposit(depositRequired, balance, balance != null);
  const [times, setTimes] = useState(1);

  const getTxFunc = async () => {
    if (isNil(proposalIndex) || isCheckingDeposit || balanceInsufficient) {
      return;
    }

    let tx = null;
    if (api.tx.democracy?.second?.meta.args.length < 2) {
      tx = api.tx.democracy.second(proposalIndex);
    } else {
      tx = api.tx.democracy.second(proposalIndex, depositorUpperBound || 1);
    }

    if (times > 1) {
      const txs = Array.from({ length: times }).fill(tx);
      tx = api.tx.utility.batch(txs);
    }

    return tx;
  };

  return (
    <>
      <VotingBalanceSigner query={query} balanceName="Voting balance" />
      <DepositRequired
        deposit={deposit}
        balanceInsufficient={balanceInsufficient}
      />
      <SecondPopupInputTimes
        times={times}
        setTimes={setTimes}
        currentTimes={depositorUpperBound}
        setSubmitDisabled={setSubmitDisabled}
      />
      <AdvanceSettings>
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <TxSubmissionButton
        getTxFunc={getTxFunc}
        disabled={balanceInsufficient || isCheckingDeposit || submitDisabled}
        onInBlock={onInBlock}
      />
    </>
  );
}

export default function Popup(props) {
  return (
    <PopupWithSigner title="Second" {...props}>
      <PopupContent />
    </PopupWithSigner>
  );
}
