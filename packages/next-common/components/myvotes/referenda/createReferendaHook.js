import { useCallback } from "react";
import { useSelector, useStore } from "react-redux";
import { useIsomorphicLayoutEffect } from "react-use";
import { useContextApi } from "next-common/context/api";
import { myReferendaVotesTriggerSelector } from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import useRealAddress from "next-common/utils/hooks/useRealAddress";

async function unsubscribe(stop) {
  try {
    await stop?.();
  } catch (error) {
    console.error("Failed to unsubscribe from class locks", error);
  }
}

// Each Redux slice has one current reader per resource. Carousel copies share
// that reader, including the interval before a subscription handle arrives.
export default function createReferendaHook(setState, start) {
  const readers = new WeakMap();

  return function useReferendaData() {
    const store = useStore();
    const trigger = useSelector(myReferendaVotesTriggerSelector);
    const api = useContextApi();
    const address = useRealAddress();

    useIsomorphicLayoutEffect(() => {
      const previous = readers.get(store);
      function release(reader) {
        reader.count--;
        if (reader.count || readers.get(store) !== reader) return;
        readers.delete(store);
        unsubscribe(reader.stop);
        store.dispatch(setState({ status: "idle" }));
      }

      if (
        previous &&
        previous.api === api &&
        previous.address === address &&
        previous.trigger === trigger
      ) {
        previous.count++;
        return () => release(previous);
      }

      readers.delete(store);
      unsubscribe(previous?.stop);
      if (!address || !api?.query?.convictionVoting) {
        store.dispatch(setState({ status: "idle" }));
        return;
      }

      const reader = { api, address, trigger, count: 1 };
      readers.set(store, reader);
      function begin() {
        let active = true;
        reader.retry = null;
        const isCurrent = () =>
          active &&
          readers.get(store) === reader &&
          trigger === myReferendaVotesTriggerSelector(store.getState());
        function publish(data, retry) {
          if (!isCurrent()) return;
          reader.retry = retry;
          store.dispatch(setState({ status: "ready", ...data }));
        }
        function fail() {
          if (!isCurrent()) return;
          active = false;
          unsubscribe(reader.stop);
          reader.stop = undefined;
          reader.retry = begin;
          store.dispatch(setState({ status: "error" }));
        }
        store.dispatch(setState({ status: "loading" }));
        return start({ api, address, isCurrent, publish, fail }).then(
          (stop) => {
            if (isCurrent()) reader.stop = stop;
            else unsubscribe(stop);
          },
          fail,
        );
      }
      begin();

      return () => release(reader);
    }, [store, api, address, trigger]);

    return useCallback(() => {
      const reader = readers.get(store);
      if (
        !reader ||
        reader.api !== api ||
        reader.address !== address ||
        reader.trigger !== trigger ||
        trigger !== myReferendaVotesTriggerSelector(store.getState())
      )
        return;
      const retry = reader.retry;
      reader.retry = null;
      return retry?.();
    }, [store, api, address, trigger]);
  };
}
