import { useCallback, useMemo, useState } from "react";
import Input from "next-common/lib/input";
import useCallFromHex from "next-common/utils/hooks/useCallFromHex";
import CallTree from "next-common/components/proposal/callTree";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import { useContextApi } from "next-common/context/api";
import { useTimepoint } from "./useTimepoint";
import { chainApiHash } from "next-common/utils/chain";
import ProposalCheckMessage from "./proposalCheckMessage";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";

export default function ProposeWithInputHex() {
  const api = useContextApi();
  const [inputHex, setInputHex] = useState("");
  const { call, isLoading } = useCallFromHex(inputHex);
  const callHash = useMemo(() => {
    if (!call) {
      return;
    }
    const encodedProposal = call.toHex();
    return chainApiHash(encodedProposal);
  }, [call]);

  const check = useTimepoint(callHash);
  const { canPropose } = check;

  const getTxFunc = useCallback(() => {
    if (!canPropose || !call) {
      return;
    }
    return api.tx(call);
  }, [api, call, canPropose]);

  return (
    <div className="flex flex-col gap-[16px]">
      <div className="flex flex-col space-y-2">
        <div className="text-textPrimary text14Bold">Call Hex</div>
        <Input
          placeholder="0x prefixed hex, e.g. 0x1234 or ascii data"
          value={inputHex}
          onChange={(e) => setInputHex(e.target.value)}
        />
        {inputHex && <CallTree call={call} isLoading={isLoading} />}
        <ProposalCheckMessage {...check} />
      </div>
      <AdvanceSettings>
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <div className="flex justify-end">
        <TxSubmissionButton
          disabled={!canPropose}
          title="Propose"
          getTxFunc={getTxFunc}
        />
      </div>
    </div>
  );
}
