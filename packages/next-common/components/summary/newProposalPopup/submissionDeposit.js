import { useSubmissionDeposit } from "next-common/context/referendumProposal";
import BigNumber from "bignumber.js";
import PopupLabel from "next-common/components/popup/label";
import { useChainSettings } from "next-common/context/chain";
import { useContextApi } from "next-common/context/api";
import CurrencyInput from "next-common/components/currencyInput";

export default function SubmissionDeposit() {
  const api = useContextApi();
  const submissionDeposit = useSubmissionDeposit(api);
  const { symbol, decimals } = useChainSettings();
  const deposit = new BigNumber(submissionDeposit || 0)
    .div(Math.pow(10, decimals))
    .toNumber();

  return (
    <div>
      <PopupLabel text="Submission Deposit" />
      <CurrencyInput disabled value={deposit} placeholder="0" symbol={symbol} />
    </div>
  );
}
