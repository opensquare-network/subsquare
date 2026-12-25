import NoData from "next-common/components/noData";
import NewDelegateButton from "next-common/components/summary/allDelegation/newDelegateButton";
import useAddressDelegation from "../myDelegationSection/publicAnnouncement/useAddressDelegation";
import React, { useState } from "react";
import { useDebounce } from "react-use";
import Delegates from "./members";
import DelegatesLoadable from "../common/loadable";

export default function ReferendaDelegationSearchResult({
  searchAddress = "",
}) {
  const [address, setAddress] = useState("");
  useDebounce(() => setAddress(searchAddress), 500, [searchAddress]);
  const pending = address !== searchAddress;
  const { value: result, loading } = useAddressDelegation(
    pending ? null : address,
  );
  if (pending || loading) return <DelegatesLoadable delegates={null} />;
  if (!result?.address) {
    return (
      <NoData
        text={
          <span>
            This address isn’t a delegate,{" "}
            <NewDelegateButton
              defaultTargetAddress={searchAddress}
              className="border-none p-0 bg-transparent text-theme500"
              iconLeft={null}
            >
              Still Delegate
            </NewDelegateButton>
          </span>
        }
      />
    );
  }

  return <Delegates delegates={[result]} />;
}
