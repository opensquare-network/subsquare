import React, { useCallback, useEffect, useState } from "react";
import { noop } from "lodash-es";
import { useRouter } from "next/router";
import Loading from "../assets/imgs/icons/block-loading.svg";
import { H2, P, Wrapper } from "./styled/notFound";
import NotFound from "./notFound";
import { useContextPapi } from "next-common/context/papi";
import { isEmptyFunc } from "next-common/utils/isEmptyFunc";

export default function CheckUnFinalizedBase({
  onChainDataFetcher = noop,
  serverPostFetcher = noop,
}) {
  const { api, checkPallet } = useContextPapi();
  const router = useRouter();
  const [isUnFinalized, setIsUnFinalized] = useState(false);
  const [isNotFound, setIsNotFound] = useState(false);

  useEffect(() => {
    if (!api || isEmptyFunc(onChainDataFetcher)) {
      return;
    }

    let cancelled = false;
    // Check if the proposal is present on-chain
    onChainDataFetcher(api, checkPallet)
      .then((onchainData) => {
        if (cancelled) return;
        if (onchainData == null) {
          // Proposal is not exist, show 404
          setIsNotFound(true);
          return;
        }

        // Proposal exists on-chain, show un-finalized
        setIsUnFinalized(true);
      })
      .catch(() => {
        if (!cancelled) setIsNotFound(true);
      });
    return () => {
      cancelled = true;
    };
  }, [api, checkPallet, onChainDataFetcher]);

  const checkServerPostAvailable = useCallback(async () => {
    if (isEmptyFunc(serverPostFetcher)) {
      return false;
    }

    const { result } = await serverPostFetcher();
    if (result) {
      // Server post is available
      return true;
    }

    return false;
  }, [serverPostFetcher]);

  useEffect(() => {
    if (!isUnFinalized) {
      return;
    }

    // Check if server post available
    let timeoutId = null;
    let cancelled = false;
    const checkAndRefresh = async () => {
      const available = await checkServerPostAvailable();
      if (cancelled) return;
      if (available) {
        // Refresh page once server post is available
        router.replace(router.asPath);
        return;
      }
      timeoutId = setTimeout(checkAndRefresh, 6000);
    };
    checkAndRefresh();

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [isUnFinalized, checkServerPostAvailable, router]);

  if (isNotFound) {
    return (
      <Wrapper className={"w-full p-4"}>
        <NotFound className="p-0" />
      </Wrapper>
    );
  }

  return (
    <Wrapper className={"w-full p-4"}>
      <Loading />
      {
        <>
          <H2>Waiting for block confirmation</H2>
          <P>
            Your proposal is on-chain, but the block hasn’t finalized yet. This
            page will update automatically once it’s confirmed.
          </P>
        </>
      }
    </Wrapper>
  );
}
