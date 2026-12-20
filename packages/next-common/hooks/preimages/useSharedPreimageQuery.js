import { useEffect, useRef, useState } from "react";
import { readSharedPreimage } from "./preimageReader";

const EMPTY_STATE = {
  resource: null,
  key: null,
  loading: false,
  value: undefined,
  error: null,
};

export default function useSharedPreimageQuery(resource, cacheKey, load) {
  const loadRef = useRef(load);
  loadRef.current = load;

  const [state, setState] = useState(EMPTY_STATE);

  useEffect(() => {
    if (!resource || !cacheKey) {
      setState((previous) =>
        previous.resource === null &&
        previous.key === null &&
        !previous.loading &&
        previous.value === undefined &&
        previous.error === null
          ? previous
          : EMPTY_STATE,
      );
      return undefined;
    }

    let cancelled = false;
    const read = readSharedPreimage(resource, cacheKey, (signal) =>
      loadRef.current(signal),
    );
    if (!read) {
      return undefined;
    }

    setState({
      resource,
      key: cacheKey,
      loading: true,
      value: undefined,
      error: null,
    });

    read.promise.then(
      (value) => {
        if (cancelled) {
          return;
        }
        setState({
          resource,
          key: cacheKey,
          loading: false,
          value,
          error: null,
        });
      },
      (error) => {
        if (cancelled) {
          return;
        }
        setState({
          resource,
          key: cacheKey,
          loading: false,
          value: undefined,
          error,
        });
      },
    );

    return () => {
      cancelled = true;
      read.release();
    };
  }, [resource, cacheKey]);

  if (!resource || !cacheKey) {
    return { value: undefined, loading: false, error: null };
  }

  if (state.resource !== resource || state.key !== cacheKey) {
    return { value: undefined, loading: true, error: null };
  }

  return state;
}
