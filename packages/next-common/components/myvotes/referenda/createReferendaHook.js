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
      const isCurrent = () =>
        readers.get(store) === reader &&
        trigger === myReferendaVotesTriggerSelector(store.getState()) &&
        !reader.failed;
      function publish(data) {
        if (isCurrent()) store.dispatch(setState({ status: "ready", ...data }));
      }
      function fail() {
        if (!isCurrent()) return;
        reader.failed = true;
        unsubscribe(reader.stop);
        reader.stop = undefined;
        store.dispatch(setState({ status: "error" }));
      }

      store.dispatch(setState({ status: "loading" }));
      start({ api, address, isCurrent, publish, fail }).then((stop) => {
        if (isCurrent()) reader.stop = stop;
        else unsubscribe(stop);
      }, fail);

      return () => release(reader);
    }, [store, api, address, trigger]);
  };
}
