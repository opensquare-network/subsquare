import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Loading from "../assets/imgs/icons/block-loading.svg";
import { H2, P, Wrapper } from "./styled/notFound";
import NotFound from "./notFound";
import DetailUnavailable from "./detail/common/detailUnavailable";
import { useContextPapi } from "next-common/context/papi";
import { readDetailResponse } from "next-common/services/detail/response";
import useRefCallback from "next-common/hooks/useRefCallback";
import { backendApi } from "next-common/services/nextApi";

const lookupTimeout = 15000;
const pollInterval = 6000;

export default function CheckUnFinalizedBase({
  onChainDataFetcher,
  serverPostUrl,
  canCheck = true,
  missingRetries = 0,
}) {
  const { api, checkPallet } = useContextPapi();
  const router = useRouter();
  const [status, setStatus] = useState("checking");
  const fetchChain = useRefCallback(onChainDataFetcher);

  useEffect(() => {
    if (!canCheck) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer;
    let retriesLeft = missingRetries;
    setStatus("checking");

    function startTimeout(failure) {
      return setTimeout(() => {
        controller.abort();
        setStatus(failure);
      }, lookupTimeout);
    }

    async function checkIndex() {
      try {
        timer = startTimeout("unavailable");
        const response = await backendApi.fetch(serverPostUrl, {}, { signal });
        if (signal.aborted) return;
        clearTimeout(timer);
        const { detail, detailUnavailable } = readDetailResponse(response);
        if (detailUnavailable) {
          setStatus("unavailable");
        } else if (detail) {
          const refreshed = await router.replace(router.asPath);
          if (refreshed === false && !signal.aborted) setStatus("unavailable");
        } else {
          timer = setTimeout(checkIndex, pollInterval);
        }
      } catch {
        clearTimeout(timer);
        if (!signal.aborted) setStatus("unavailable");
      }
    }

    async function checkChain() {
      // An unreachable node can leave the provider without an API indefinitely.
      timer = startTimeout("chainError");
      if (!api) return;
      try {
        const record = await fetchChain(api, checkPallet, signal);
        if (signal.aborted) return;
        clearTimeout(timer);
        if (record == null) {
          if (retriesLeft > 0) {
            retriesLeft -= 1;
            timer = setTimeout(checkChain, pollInterval);
          } else {
            setStatus("missing");
          }
          return;
        }
        setStatus("indexing");
        checkIndex();
      } catch {
        clearTimeout(timer);
        if (!signal.aborted) setStatus("chainError");
      }
    }

    checkChain();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    api,
    checkPallet,
    canCheck,
    fetchChain,
    serverPostUrl,
    router,
    missingRetries,
  ]);

  if (!canCheck || status === "missing") return <NotFound />;
  if (status === "chainError" || status === "unavailable") {
    return <DetailUnavailable chain={status === "chainError"} />;
  }
  return (
    <Wrapper className="w-full p-4" role="status">
      <Loading />
      {status === "indexing" ? (
        <>
          <H2>Waiting for indexing</H2>
          <P>
            This record is on-chain. The page will update automatically when
            it’s indexed.
          </P>
        </>
      ) : (
        <H2>Checking the blockchain…</H2>
      )}
    </Wrapper>
  );
}
