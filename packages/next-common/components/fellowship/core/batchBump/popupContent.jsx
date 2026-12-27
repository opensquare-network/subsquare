import { useCallback, memo, useRef } from "react";
import { useIsomorphicLayoutEffect } from "react-use";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import { batchCallbacks } from "next-common/utils/sendTransaction/batchCallbacks";
import { useContextApi } from "next-common/context/api";
import { useChain } from "next-common/context/chain";
import { isCollectivesChain } from "next-common/utils/chain";
import {
  useCoreFellowshipPallet,
  useRankedCollectivePallet,
} from "next-common/context/collectives/collectives";
import { rankColumn, memberColumn } from "./columns";
import { MapSelectableList } from "next-common/components/dataList/selectableList";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import { useDispatch } from "react-redux";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";
import readEligibleMembers from "./readEligibleMembers";
import useBumpSelection from "./useBumpSelection";

function PopupContent({
  expiredMembers = [],
  isLoading,
  onInBlock,
  onFinalized,
}) {
  const api = useContextApi();
  const core = useCoreFellowshipPallet();
  const collective = useRankedCollectivePallet();
  const chain = useChain();
  const dispatch = useDispatch();
  const { selected, selectedRows, setSelectedRows, narrow, changed } =
    useBumpSelection(expiredMembers, isLoading);
  // The submission hook guards wallet handoff. Also discard late RPC
  // results before they can change the visible selection.
  const visit = useRef(null);
  useIsomorphicLayoutEffect(() => {
    visit.current = {};
    return () => {
      visit.current = null;
    };
  }, [api, chain, core, collective, selected]);
  const memberCount = selected?.length ?? 0;
  const disabled = !api || !memberCount;
  const build = useCallback(() => {
    if (disabled) return;
    const txs = selected.map(({ address }) => api.tx[core].bump(address));
    return txs.length > 1 ? api.tx.utility.batch(txs) : txs[0];
  }, [api, core, selected, disabled]);

  async function confirm() {
    if (disabled) return;
    const current = visit.current;
    const remaining = await readEligibleMembers({
      api,
      core,
      collective,
      useRelayHeight: isCollectivesChain(chain),
      members: selected,
    });
    if (visit.current !== current) return;
    if (remaining.length !== memberCount) {
      narrow(remaining);
      return;
    }
    return build();
  }

  const callbacks = batchCallbacks(onInBlock);
  function onTxError(error) {
    // The successful prefix of utility.batch may already be on chain even
    // if the list refresh has not arrived yet.
    if (error.outcome === "interrupted" && error.failedIndex > 0)
      narrow(selected.slice(error.failedIndex));
    callbacks.onTxError(error);
  }

  async function handleFinalized() {
    const candidate = selected[0].rank === 0;
    const noun = candidate ? "candidate" : "member";
    const action = candidate ? "offboarded" : "demoted";
    dispatch(
      newSuccessToast(
        `${memberCount} ${noun}${
          memberCount === 1 ? "" : "s"
        } ${action} successfully`,
      ),
    );
    await onFinalized?.();
  }

  return (
    <>
      <div className="max-h-[450px]">
        <MapSelectableList
          columnsDef={[rankColumn, memberColumn]}
          data={expiredMembers}
          getRowKey={(m) => m.address}
          loading={isLoading}
          noDataText="No eligible members."
          className="max-h-[450px] overflow-auto"
          setSelectedRows={setSelectedRows}
          selectedRows={selectedRows}
        />
      </div>
      {changed && !isLoading && (
        <div role="alert" className="text14Medium text-textSecondary">
          {memberCount
            ? "The selection changed. Review the remaining members and confirm again."
            : "No selected members remain eligible."}
        </div>
      )}
      <AdvanceSettings>
        <EstimatedGas getTxFunc={build} />
      </AdvanceSettings>
      <TxSubmissionButton
        submissionKey={[
          chain,
          core,
          collective,
          selected?.map((m) => [m.address, m.rank, m.status.lastProof]),
        ]}
        getTxFunc={confirm}
        onInBlock={callbacks.onInBlock}
        onTxError={onTxError}
        onFinalized={handleFinalized}
        disabled={disabled}
      />
    </>
  );
}

export default memo(PopupContent);
