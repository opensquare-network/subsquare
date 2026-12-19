import LoadableContent from "next-common/components/common/loadableContent";
import { InfoDocs } from "@osn/icons/subsquare";
import { cn } from "next-common/utils";
import { useCallback, useState } from "react";
import dynamicPopup from "next-common/lib/dynamic/popup";
import { TagWrapper } from "next-common/components/comment/voteTag/referendaVoteTag";
import { ThemedTag } from "next-common/components/tags/state/styled";
import Tooltip from "next-common/components/tooltip";
import useSchedulerCalls from "next-common/hooks/useSchedulerCalls";
import useSchedulerQuery from "next-common/hooks/useSchedulerQuery";
import PapiCallTreeView from "next-common/components/papiCallTreeView";
import { convertPapiCallTreeToTableView } from "next-common/utils/papi/convertPapiCallTreeToTableView";

const CallDetailPopup = dynamicPopup(() =>
  import("next-common/components/callDetailPopup"),
);

export default function CallColumnContent({ call }) {
  const calls = useSchedulerCalls();
  const inline = call?.type === "Inline" ? call.value : null;
  const { hash, len } = call?.type === "Lookup" ? call.value ?? {} : {};
  const query = useCallback(
    async (signal) => {
      const bytes = inline || (await calls.getPreimage(hash, len, signal));
      if (signal.aborted || !bytes) return null;
      const metadata = await calls.getMetadata();
      if (signal.aborted) return null;
      const { decodeCallTree } = await import(
        "next-common/utils/callDecoder/decoder.mjs"
      );
      if (!signal.aborted) return decodeCallTree(bytes, metadata);
    },
    [calls, inline, hash, len],
  );
  const enabled = calls && (inline || hash);
  const { data, loading, error } = useSchedulerQuery(enabled ? query : null);
  if (!enabled || error) return null;
  return (
    <LoadableContent size={20} isLoading={loading}>
      {!loading && <CallImpl callTree={data} />}
    </LoadableContent>
  );
}

function CallImpl({ callTree }) {
  const [detailPopupVisible, setDetailPopupVisible] = useState(false);

  const PapiTree = useCallback(
    () => <PapiCallTreeView proposal={callTree} />,
    [callTree],
  );

  if (!callTree) {
    return null;
  }

  const { section, method } = callTree;

  return (
    <>
      <TagWrapper className="flex items-center gap-x-1 justify-end">
        <span className="inline-flex gap-x-1">
          <ThemedTag>{section}</ThemedTag>
          <ThemedTag>{method}</ThemedTag>
        </span>

        <Tooltip content="Call Detail">
          <InfoDocs
            role="button"
            className={cn(
              "w-4 h-4 relative top-[0.5px]",
              "[&_path]:stroke-textTertiary [&_path]:hover:stroke-textSecondary",
              "[&_path]:fill-textTertiary [&_path]:hover:fill-textSecondary",
            )}
            onClick={() => setDetailPopupVisible(true)}
          />
        </Tooltip>
      </TagWrapper>

      {detailPopupVisible && (
        <CallDetailPopup
          customCallTree={PapiTree}
          tableViewData={convertPapiCallTreeToTableView(callTree)}
          jsonViewData={callTree}
          setShow={setDetailPopupVisible}
        />
      )}
    </>
  );
}
