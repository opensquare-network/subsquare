import { sortBy } from "lodash-es";
import ListTitleBar from "next-common/components/listTitleBar";
import DesktopList from "./desktop";
import MobileList from "./mobile";
import ResponsiveList from "./responsiveList";
import SearchBox from "../searchBox";
import { useMemo, useState } from "react";
import MyDeposit from "./myDeposit";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { isSameAddress } from "next-common/utils";
import { useCombinedPreimageHashesLegacy } from "next-common/hooks/usePreimageHashes";
import { useCombinedPreimageHashesPapi } from "next-common/hooks/usePreimageHashesPapi";
import { useChainSettings } from "next-common/context/chain";

function parseStatus(status, method) {
  const statusName = Object.keys(status || {})[0];
  if (!statusName) return {};
  const { deposit = [], ticket = [] } = status[statusName];
  if (method === "statusFor") {
    return {
      statusName,
      deposit,
    };
  }
  return {
    statusName,
    ticket,
  };
}

function filterPreimages(data, searchValue, isMyDepositOn, realAddress) {
  return sortBy(data || [], (item) => item.data[0]).filter(
    ({ data: [hash, status], method }) => {
      if (!hash.includes(searchValue.toLowerCase())) {
        return false;
      }

      const { deposit, ticket } = parseStatus(status, method);
      const [who] = ticket || deposit || [];
      if (isMyDepositOn && realAddress) {
        return isSameAddress(who, realAddress);
      }

      return true;
    },
  );
}

function PreImagesListContent({ data, loading, error, retry }) {
  const [searchValue, setSearchValue] = useState("");
  const [isMyDepositOn, setIsMyDepositOn] = useState(false);
  const realAddress = useRealAddress();

  const filteredData = useMemo(
    () => filterPreimages(data, searchValue, isMyDepositOn, realAddress),
    [data, searchValue, isMyDepositOn, realAddress],
  );

  return (
    <div className="flex flex-col gap-[16px]">
      <div className="flex max-md:flex-col items-center gap-[24px] max-md:px-[24px] max-md:gap-[8px] mr-6 max-md:mr-0">
        <div className="flex grow justify-between max-md:w-full">
          <ListTitleBar
            className={"max-md:-ml-6"}
            title="List"
            titleCount={filteredData?.length}
          />
          {realAddress && (
            <MyDeposit isOn={isMyDepositOn} setIsOn={setIsMyDepositOn} />
          )}
        </div>
        <SearchBox
          value={searchValue}
          setValue={setSearchValue}
          isDebounce={true}
          placeholder="Search hash"
        />
      </div>
      {error && (
        <div role="status" className="text14Medium text-textTertiary">
          Unable to load all preimages.
          <button type="button" className="ml-2 text-textLink" onClick={retry}>
            Retry now
          </button>
        </div>
      )}
      {(!error || filteredData.length > 0) && (
        <ResponsiveList
          desktop={DesktopList}
          mobile={MobileList}
          searching={!!searchValue}
          filtered={isMyDepositOn && !!realAddress}
          data={filteredData}
          loading={loading}
        />
      )}
    </div>
  );
}

export function LegacyPreImagesList() {
  const { hashes, loading, error, retry } = useCombinedPreimageHashesLegacy();
  return (
    <PreImagesListContent
      data={hashes}
      loading={loading}
      error={error}
      retry={retry}
    />
  );
}

export function PapiPreImagesList() {
  const { hashes, loading, error, retry } = useCombinedPreimageHashesPapi();
  return (
    <PreImagesListContent
      data={hashes}
      loading={loading}
      error={error}
      retry={retry}
    />
  );
}

export default function PreImagesList() {
  const { enablePapi } = useChainSettings();

  return enablePapi ? <PapiPreImagesList /> : <LegacyPreImagesList />;
}
