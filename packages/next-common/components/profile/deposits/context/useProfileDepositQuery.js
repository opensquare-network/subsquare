import { useCallback, useEffect, useRef, useState } from "react";

export const DEPOSIT_QUERY_STATUS = {
  IDLE: "idle",
  LOADING: "loading",
  SUCCESS: "success",
  ERROR: "error",
};

function sameInputs(previous, next) {
  if (!previous || previous.length !== next.length) {
    return false;
  }
  return previous.every((value, index) => Object.is(value, next[index]));
}

// Loads one deposit source only while `active` is true. Results are kept
// while the profile page stays mounted and dropped as soon as any input such
// as the address or API instance changes. A late response from an interrupted
// request is ignored instead of overwriting the current state.
export default function useProfileDepositQuery({
  active,
  applicable = true,
  ready = true,
  fallback = null,
  deps = [],
  load,
}) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({
    status: DEPOSIT_QUERY_STATUS.IDLE,
    data: null,
    error: null,
  });
  const loadRef = useRef(load);
  loadRef.current = load;
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;
  const completedRef = useRef(null);
  const inputs = [applicable, ready, attempt, ...deps];

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    if (sameInputs(completedRef.current, inputs)) {
      return undefined;
    }

    if (!applicable) {
      completedRef.current = inputs;
      setState({
        status: DEPOSIT_QUERY_STATUS.SUCCESS,
        data: fallbackRef.current,
        error: null,
      });
      return undefined;
    }

    if (!ready) {
      completedRef.current = null;
      setState({
        status: DEPOSIT_QUERY_STATUS.LOADING,
        data: null,
        error: null,
      });
      return undefined;
    }

    let cancelled = false;
    let settled = false;
    setState({
      status: DEPOSIT_QUERY_STATUS.LOADING,
      data: null,
      error: null,
    });

    Promise.resolve()
      .then(() => loadRef.current())
      .then((data) => {
        settled = true;
        if (cancelled) {
          return;
        }
        completedRef.current = inputs;
        setState({
          status: DEPOSIT_QUERY_STATUS.SUCCESS,
          data,
          error: null,
        });
      })
      .catch((error) => {
        settled = true;
        if (cancelled) {
          return;
        }
        completedRef.current = inputs;
        setState({
          status: DEPOSIT_QUERY_STATUS.ERROR,
          data: null,
          error,
        });
      });

    return () => {
      cancelled = true;
      if (!settled) {
        completedRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ...inputs]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return { ...state, retry };
}
