import { useCallback, useEffect, useRef, useState } from "react";
import { backendApi } from "next-common/services/nextApi";

export default function useFetchUserInfo(address, { initialUser } = {}) {
  const targetAddress = address || null;
  const hasInitialUser = initialUser !== undefined;
  const requestIdRef = useRef(0);
  const [state, setState] = useState({
    address: targetAddress,
    user: hasInitialUser ? initialUser : null,
    isLoading: !!targetAddress && !hasInitialUser,
  });

  const fetch = useCallback(async () => {
    if (!targetAddress) {
      return;
    }

    const requestId = ++requestIdRef.current;
    setState((previous) => ({
      address: targetAddress,
      user: previous.address === targetAddress ? previous.user : null,
      isLoading: true,
    }));

    try {
      const result = await backendApi.fetch(`users/${targetAddress}`);
      if (requestIdRef.current !== requestId) {
        return;
      }
      setState({
        address: targetAddress,
        user: result?.result ?? null,
        isLoading: false,
      });
    } catch {
      if (requestIdRef.current !== requestId) {
        return;
      }
      setState({
        address: targetAddress,
        user: null,
        isLoading: false,
      });
    }
  }, [targetAddress]);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!targetAddress) {
      setState({ address: null, user: null, isLoading: false });
      return undefined;
    }

    if (hasInitialUser) {
      setState({
        address: targetAddress,
        user: initialUser,
        isLoading: false,
      });
    } else {
      setState({ address: targetAddress, user: null, isLoading: true });
      backendApi
        .fetch(`users/${targetAddress}`)
        .then((result) => {
          if (requestIdRef.current !== requestId) {
            return;
          }
          setState({
            address: targetAddress,
            user: result?.result ?? null,
            isLoading: false,
          });
        })
        .catch(() => {
          if (requestIdRef.current !== requestId) {
            return;
          }
          setState({
            address: targetAddress,
            user: null,
            isLoading: false,
          });
        });
    }

    return () => {
      if (requestIdRef.current === requestId) {
        requestIdRef.current += 1;
      }
    };
  }, [targetAddress, hasInitialUser, initialUser]);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
    };
  }, []);

  const current = state.address === targetAddress;
  const isLoading = current
    ? state.isLoading
    : !!targetAddress && !hasInitialUser;
  const user = current ? state.user : hasInitialUser ? initialUser : null;

  return { fetch, user, isLoading };
}
