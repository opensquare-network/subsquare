import { useContext } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RpcFailoverContext } from "next-common/context/api/rpcFailover";
import {
  autoSwitchSelector,
  currentNodeSelector,
  nodesSelector,
  setAutoSwitch,
} from "next-common/store/reducers/nodeSlice";

export default function NodeConnectionAlert() {
  const failover = useContext(RpcFailoverContext);
  const dispatch = useDispatch();
  const autoSwitch = useSelector(autoSwitchSelector);
  const currentNode = useSelector(currentNodeSelector);
  const nodes = useSelector(nodesSelector);
  if (!failover?.exhausted) return null;

  const name = nodes.find(({ url }) => url === currentNode)?.name;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-red100 px-4 py-2 text14Medium text-textPrimary"
    >
      <span>
        {autoSwitch
          ? "No RPC nodes available."
          : `Unable to connect to ${name ?? currentNode}.`}
      </span>
      <button type="button" className="underline" onClick={failover.retry}>
        Retry
      </button>
      {!autoSwitch && (
        <button
          type="button"
          className="underline"
          onClick={() => dispatch(setAutoSwitch(true))}
        >
          Enable Auto Switch
        </button>
      )}
    </div>
  );
}
