import { useCallback, useState, useReducer } from "react";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";
import { sameVotingBatch } from "next-common/utils/convictionVotingBatch";

function Retry({ message, retry, label = "Retry" }) {
  return (
    <div role="alert" className="text14Medium text-textSecondary">
      {message}{" "}
      <button type="button" className="text-theme500" onClick={retry}>
        {label}
      </button>
    </div>
  );
}

function asTransaction(txs) {
  return txs.length === 1 ? txs[0] : txs;
}

function Preview({
  initial,
  build,
  retry,
  emptyMessage,
  children,
  onTxError,
  ...props
}) {
  const [updated, setUpdated] = useState(null);
  const plan = updated ?? initial;
  const estimate = useCallback(async () => asTransaction(plan.txs), [plan]);
  const confirm = async () => {
    const fresh = await build();
    if (fresh.invalid) throw new Error(fresh.invalid);
    if (!sameVotingBatch(plan.txs, fresh.txs)) {
      setUpdated(fresh);
      return;
    }
    return asTransaction(fresh.txs);
  };
  if (!plan.txs.length)
    return <Retry message={emptyMessage} retry={retry} label="Check again" />;
  const count = plan.txs.length;
  return (
    <>
      {updated && (
        <div role="alert" className="text14Medium text-textSecondary">
          The transactions changed. Review the updated details and confirm
          again.
        </div>
      )}
      {children ? (
        children(plan)
      ) : (
        <div className="text12Medium text-textSecondary">
          Tracks {plan.trackIds.map((id) => "#" + id).join(", ")}
        </div>
      )}
      {count > 1 && (
        <div className="text12Medium text-textTertiary">
          This batch requires {count} transactions. Please sign them one by one.
        </div>
      )}
      <AdvanceSettings>
        <EstimatedGas getTxFunc={estimate} />
      </AdvanceSettings>
      <TxSubmissionButton
        {...props}
        getTxFunc={confirm}
        onTxError={(error) => {
          onTxError?.(error);
          if (
            error.outcome === "interrupted" ||
            error.outcome === "partial" ||
            error.transactionIndex > 0
          ) {
            retry();
          }
        }}
      />
    </>
  );
}

// A change to the builder invalidates the previous preview and unmounts its
// submission button, so a late RPC reply cannot start an obsolete signature.
function BatchQuery({ build, disabled, retry, ...props }) {
  const result = useAsyncQuery(disabled ? null : build);
  if (result?.failed)
    return (
      <Retry
        message={
          result.error?.message || "Could not load the transaction preview."
        }
        retry={retry}
      />
    );
  if (result?.value?.invalid)
    return (
      <div role="alert" className="text14Medium text-textSecondary">
        {result.value.invalid}
      </div>
    );
  if (!result?.value)
    return (
      <TxSubmissionButton
        title={props.title}
        disabled
        loading={!disabled && !result}
      />
    );
  return (
    <Preview {...props} build={build} initial={result.value} retry={retry} />
  );
}

export default function VotingBatch(props) {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  return <BatchQuery key={attempt} retry={retry} {...props} />;
}
