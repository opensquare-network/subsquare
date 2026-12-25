import NoData from "next-common/components/noData";
import LoadError from "./loadError";
import useAddressDelegation from "./useAddressDelegation";
import React, { useState } from "react";
import { useDebounce } from "react-use";
import DelegatesLoadable from "./loadable";

export default function SearchResult({
  searchAddress = "",
  Members,
  DelegateButton,
}) {
  const [address, setAddress] = useState("");
  useDebounce(() => setAddress(searchAddress), 500, [searchAddress]);
  const pending = address !== searchAddress;
  const {
    value: result,
    loading,
    failed,
    error,
    retry,
  } = useAddressDelegation(pending ? null : address);
  if (pending || loading) return <DelegatesLoadable delegates={null} />;
  if (failed && error?.status !== 404) {
    return <LoadError retry={retry}>Failed to look up delegate.</LoadError>;
  }
  if (!result?.address) {
    return (
      <NoData
        text={
          <span>
            This address isn’t a delegate,{" "}
            <DelegateButton
              defaultTargetAddress={searchAddress}
              className="border-none p-0 bg-transparent text-theme500"
              iconLeft={null}
            >
              Still Delegate
            </DelegateButton>
          </span>
        }
      />
    );
  }

  return <Members delegates={[result]} />;
}
