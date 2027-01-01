import React, {
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from "react";
import { RpcFailoverContext } from "next-common/context/api/rpcFailover";
import ListTitleBar from "next-common/components/listTitleBar";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import SearchBox from "../../searchBox";
import MyDeposit from "../myDeposit";
import { queryPreimages } from "./gql";
import { isSameAddress } from "next-common/utils";
import DesktopList from "./desktop";
import MobileList from "./mobile";
import ResponsiveList from "../responsiveList";
import { getPreimageTicket } from "./common";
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

async function decodePreimages(
  preimages,
  { enablePapi, client, loadRelayMetadata },
  signal,
) {
  if (!preimages.length) {
    return preimages;
  }
  if (!enablePapi) {
    return decodeInSlices(preimages, (item) =>
      decodeWithLegacyApi(item, client),
    );
  }

  const metadata = await getPapiMetadata(client, signal);
  signal.throwIfAborted();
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
  const decode = (bytes) => decodePreimageCall(bytes, sources, signal);
  return decodeInSlices(preimages, (item) => {
    signal.throwIfAborted();
    return decodeWithPapi(item, decode);
  });
}

function replacePreimage(rows, hash, matches) {
  const next = rows.filter((row) => row.hash !== hash);
  if (matches.length) {
    // The server orders the list by hash, including newly inserted rows.
    const index = next.findIndex((row) => row.hash > hash);
    next.splice(index < 0 ? next.length : index, 0, matches[0]);
  }
  return next;
}

function useServerPreimages() {
  const { trigger, hash } = useSelector((state) => state.preImages);
  const { enablePapi } = useChainSettings();
  const api = useContextApi();
  const { client, connectionStatus, connectionError, retryConnection } =
    useContextPapi();
  const loadRelayMetadata = useRelayChainMetadata(enablePapi);
  // Connecting the unused legacy API must not restart PAPI decoding.
  const activeClient = enablePapi ? client : api;
  const source = useMemo(
    () => ({ enablePapi, client: activeClient, loadRelayMetadata }),
    [enablePapi, activeClient, loadRelayMetadata],
  );
  const [attempt, retry] = useReducer((value) => value + 1, 0);
  const [result, setResult] = useState(null);
  const current = result?.source === source ? result : null;
  const loading =
    !current || current.trigger !== trigger || current.attempt !== attempt;

  useEffect(() => {
    if (!source.client || !loading) {
      return;
    }
    // A skipped or superseded refresh may have changed a different hash.
    const partial =
      hash &&
      current?.data &&
      !current.failed &&
      current.trigger + 1 === trigger &&
      current.attempt === attempt;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const preimages = partial
          ? await queryPreimages(hash)
          : await queryPreimages();
        if (signal.aborted) return;
        const decoded = await decodePreimages(preimages, source, signal);
        if (signal.aborted) return;
        const data = partial
          ? replacePreimage(current.data, hash, decoded)
          : decoded;
        setResult({ source, trigger, attempt, data });
      } catch {
        if (!signal.aborted) {
          setResult((previous) => ({
            source,
            trigger,
            attempt,
            data: previous?.source === source ? previous.data : undefined,
            failed: true,
          }));
        }
      }
    }
    load();
    return () => controller.abort();
  }, [source, trigger, attempt, current, hash, loading]);

  return {
    data: current?.data,
    loading,
    failed: !loading && current.failed,
    retry,
    waitingForApi: !activeClient,
    connectionFailed:
      enablePapi && (connectionStatus === "error" || !!connectionError),
    retryConnection,
  };
}

export default function PreImagesList() {
  const {
    data,
    loading,
    failed,
    retry,
    waitingForApi,
    connectionFailed,
    retryConnection,
  } = useServerPreimages();
  const failover = useContext(RpcFailoverContext);
  const [searchValue, setSearchValue] = useState("");
  const [isMyDepositOn, setIsMyDepositOn] = useState(false);
  const realAddress = useRealAddress();

  const filteredData = useMemo(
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

  if (waitingForApi && (failover?.exhausted || connectionFailed)) {
    return (
      <div role="status" className="text14Medium text-textTertiary">
        {failover?.exhausted
          ? "Unable to connect to any RPC node. Retrying automatically."
          : "Unable to connect to the RPC node."}
        <button
          type="button"
          className="ml-2 text-textLink"
          onClick={failover?.exhausted ? failover.retry : retryConnection}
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
      {failed && (
        <div role="status" className="text14Medium text-textTertiary">
          {data ? "Unable to refresh preimages." : "Unable to load preimages."}
          <button type="button" className="ml-2 text-textLink" onClick={retry}>
            Retry now
          </button>
        </div>
      )}
      {(!failed || filteredData?.length > 0) && (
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
