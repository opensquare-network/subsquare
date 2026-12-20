import { useId } from "react";
import { cn } from "next-common/utils";
import { NeutralPanel } from "../styled/containers/neutralPanel";
import { useDispatch, useSelector } from "react-redux";
import {
  autoSwitchSelector,
  nodesSelector,
  setAutoSwitch,
  setCurrentNode,
} from "next-common/store/reducers/nodeSlice";
import NodeSignalIcon from "./nodeSignalIcon";
import NodeSelectedIcon from "./nodeSelectedIcon";
import useNodePreviews from "next-common/services/chain/apis/useNodePreviews";

function AutoSwitch() {
  const description = useId();
  const enabled = useSelector(autoSwitchSelector);
  const dispatch = useDispatch();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label="Auto Switch"
      aria-describedby={description}
      className="mt-2 flex w-full items-center justify-between gap-3 border-t border-neutral300 px-2 pt-3 pb-1 text14Medium"
      onClick={() => dispatch(setAutoSwitch(!enabled))}
    >
      <span className="text-left">
        Auto Switch
        <span id={description} className="block text12Medium text-textTertiary">
          Switch nodes if the connection fails
        </span>
      </span>
      <span
        className={cn(
          "flex h-4 w-7 shrink-0 items-center rounded-full px-0.5 transition-colors",
          enabled ? "bg-theme500 justify-end" : "bg-neutral500",
        )}
      >
        <span className="h-3 w-3 rounded-full bg-neutral100" />
      </span>
    </button>
  );
}

function NodeStatus({ status, delay }) {
  if (status === "Failed")
    return <span className="text12Medium text-red500">Failed</span>;
  if (status === "Connecting")
    return <span className="text12Medium text-textTertiary">Connecting</span>;
  if (delay === "error")
    return <span className="text12Medium text-red500">Unavailable</span>;
  if (!Number.isFinite(delay)) return null;
  return <span className="text12Medium text-textTertiary">{delay} ms</span>;
}

export default function NodeOptions({
  small,
  status,
  currentNodeSetting,
  setShow,
}) {
  const nodes = useSelector(nodesSelector);
  const dispatch = useDispatch();
  useNodePreviews();

  function selectNode(url) {
    dispatch(setCurrentNode({ url, refresh: true }));
    setShow(false);
  }

  return (
    <NeutralPanel
      className={cn(
        "z-[1]",
        "absolute right-0",
        "mt-1 p-2",
        "text-textPrimary",
        "w-full",
        "border border-neutral300 !shadow-200 rounded-lg",
        small && "w-[304px]",
      )}
    >
      <div className="max-h-[50vh] overflow-y-auto">
        {nodes.map((node, idx) => {
          const active = node.url === currentNodeSetting.url;
          const connected = active && status === "Connected";

          return (
            <button
              key={idx}
              type="button"
              aria-current={connected ? "true" : undefined}
              title={node.url}
              className={cn(
                "flex w-full items-center justify-between gap-1",
                "py-1.5 px-2",
                "rounded-lg",
                "text-textPrimary text14Medium",
                "whitespace-nowrap",
                "hover:bg-neutral200",
                active && "bg-neutral200",
              )}
              onClick={() => selectNode(node.url)}
            >
              <span className="flex min-w-0 items-center gap-x-2">
                <NodeSignalIcon delay={node.delay} className="shrink-0" />
                <span className="truncate">{node.name}</span>
                <NodeStatus
                  status={active ? status : null}
                  delay={node.delay}
                />
              </span>
              <NodeSelectedIcon className="shrink-0" selected={connected} />
            </button>
          );
        })}
      </div>
      <AutoSwitch />
    </NeutralPanel>
  );
}
