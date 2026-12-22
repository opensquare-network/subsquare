import React, { useContext, useMemo, useState } from "react";
import { RpcFailoverContext } from "next-common/context/api/rpcFailover";
import { useAsync } from "react-use";
import ListTitleBar from "next-common/components/listTitleBar";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import SearchBox from "../../searchBox";
import MyDeposit from "../myDeposit";
import { queryPreimages } from "./gql";
import { isSameAddress } from "next-common/utils";
import DesktopList from "./desktop";
import MobileList from "./mobile";
import { getPreimageTicket } from "./common";
import { preImagesTriggerSelector } from "next-common/store/reducers/preImagesSlice";
import { useSelector } from "react-redux";
import { useContextPapi } from "next-common/context/papi";
import { useContextApi } from "next-common/context/api";
import { parsePreImageCall } from "next-common/components/proposal/preImage";
import { useChainSettings } from "next-common/context/chain";
import { getCachedMetadata as getPapiMetadata } from "next-common/utils/papi/getCachedMetadata";
import {
  addLengthWarning,
  addDecodeError,
  addNoPreimageBytes,
  decodeWithPapi,
} from "./decode";
import { decodeInSlices } from "./decodeInSlices";
import useRelayChainMetadata from "next-common/hooks/preimages/useRelayChainMetadata";

function decodeWithLegacyApi(item, api) {
  if (!api.registry) {
    return addDecodeError(item, "Legacy decode is not available");
  }

  if (!item.hex) {
    return addNoPreimageBytes(item);
  }

  const proposal = parsePreImageCall(item.hex, api);
  if (!proposal) {
    return addDecodeError(
      item,
      "Unable to decode preimage bytes into a valid Call",
    );
  }

  return addLengthWarning(item, proposal, proposal.encodedLength);
}

function useServerPreimages() {
  const trigger = useSelector(preImagesTriggerSelector);
  const { enablePapi } = useChainSettings();
  const api = useContextApi();
  const { client } = useContextPapi();
  const loadRelayMetadata = useRelayChainMetadata(enablePapi);

  // The legacy api is not used while papi is enabled, and leaving it out of
  // the dependencies avoids decoding every preimage again when it connects.
  const dependencies = enablePapi
    ? [trigger, enablePapi, client, loadRelayMetadata]
    : [trigger, enablePapi, api];

  // Nothing can be decoded before the api of the chain is ready. Waiting for
  // it keeps the list from being fetched, rendered and decoded twice: once
  // while the api connects, and once more when it is there.
  const waitingForApi = enablePapi ? !client : !api;

  const { value: parsedPreimages, loading } = useAsync(async () => {
    if (waitingForApi) {
      return null;
    }

    const preimages = await queryPreimages();
    if (!preimages) {
      return null;
    }

    if (!enablePapi) {
      return decodeInSlices(preimages, (item) =>
        decodeWithLegacyApi(item, api),
      );
    }

    const metadata = await getPapiMetadata(client);
    if (!metadata) {
      return preimages.map((item) =>
        addDecodeError(item, "Unable to load metadata for PAPI decode"),
      );
    }

    const sources = [() => metadata];
    // One attempt per list, including failures. A later refresh can try again.
    if (loadRelayMetadata) {
      let pending;
      sources.push(() => (pending ??= loadRelayMetadata()));
    }
    const { decodePreimageCall } = await import(
      "next-common/utils/preimage/decodeCall.mjs"
    );
    const decode = (bytes) => decodePreimageCall(bytes, sources);
    return decodeInSlices(preimages, (item) => decodeWithPapi(item, decode));
  }, dependencies);

  return {
    value: parsedPreimages,
    loading: loading || waitingForApi,
    waitingForApi,
  };
}

export default function PreImagesList() {
  const { value: data, loading, waitingForApi } = useServerPreimages();
  const failover = useContext(RpcFailoverContext);
  const [searchValue, setSearchValue] = useState("");
  const [isMyDepositOn, setIsMyDepositOn] = useState(false);
  const realAddress = useRealAddress();

  let filteredData = useMemo(
    () =>
      data?.filter((preimage) => {
        if (!preimage.hash.includes(searchValue.toLowerCase())) {
          return false;
        }
        if (isMyDepositOn && realAddress) {
          const ticket = getPreimageTicket(preimage);
          return isSameAddress(ticket?.who, realAddress);
        }
        return true;
      }),
    [data, searchValue, isMyDepositOn, realAddress],
  );

  if (waitingForApi && failover?.exhausted) {
    return (
      <div role="status" className="text14Medium text-textTertiary">
        Unable to connect to any RPC node. Retrying automatically.
        <button
          type="button"
          className="ml-2 text-textLink"
          onClick={failover.retry}
        >
          Retry now
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[16px]">
      <div className="flex max-md:flex-col items-center gap-[24px] max-md:px-[24px] max-md:gap-[8px] mr-6 max-md:mr-0">
        <div className="flex grow justify-between max-md:w-full">
          <ListTitleBar
            className={"max-md:-ml-6"}
            title="List"
            titleCount={filteredData?.length || 0}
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
      <div className="max-md:hidden">
        <DesktopList data={filteredData} loading={loading} />
      </div>
      <div className="hidden max-md:block">
        <MobileList data={filteredData} loading={loading} />
      </div>
    </div>
  );
}
