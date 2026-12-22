import useCallFromHex from "next-common/utils/hooks/useCallFromHex";
import CallTree from "next-common/components/proposal/callTree";
import { useEffect } from "react";

export default function ProposeTree({ callHex, setValue }) {
  const { call, isLoading } = useCallFromHex(callHex);

  useEffect(() => {
    if (!setValue) {
      return;
    }

    setValue({ isValid: !isLoading && !!call, data: call || null });
  }, [call, isLoading, setValue]);

  return <CallTree call={call} isLoading={isLoading} />;
}
