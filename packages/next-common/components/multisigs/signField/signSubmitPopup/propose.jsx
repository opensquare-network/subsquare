import ProposeExtrinsicWithToggleTabs from "./tabs";
import CallTree from "next-common/components/proposal/callTree";
import { useMultisigSignContext } from "./context";

export default function PopupPropose() {
  const { callHex, call, isLoading } = useMultisigSignContext();

  return callHex ? (
    <CallTree call={call} isLoading={isLoading} />
  ) : (
    <ProposeExtrinsicWithToggleTabs />
  );
}
