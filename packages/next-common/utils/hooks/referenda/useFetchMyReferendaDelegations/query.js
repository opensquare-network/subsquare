import { useCallback, useMemo, useSyncExternalStore } from "react";
import useRealAddress from "next-common/utils/hooks/useRealAddress";

const active = new Set();
const waiting = { delegations: null, failed: false };
const disconnected = { delegations: [], failed: false };

function createReader(api, address, read) {
  const listeners = new Set();
  let revision = 0;
  let timer;
  const reader = {
    api,
    address,
    read,
    listeners,
    snapshot: waiting,
    refresh() {
      clearTimeout(timer);
      load();
      // The node's best block may lag the in-block callback.
      timer = setTimeout(load, 3000);
    },
    stop() {
      clearTimeout(timer);
      revision++;
      active.delete(reader);
    },
  };

  function publish(snapshot) {
    reader.snapshot = snapshot;
    listeners.forEach((notify) => notify());
  }

  async function load() {
    if (!active.has(reader)) return;
    const request = ++revision;
    if (reader.snapshot.failed) publish(waiting);
    try {
      const delegations = await read(api, address);
      if (request === revision) publish({ delegations, failed: false });
    } catch {
      // A failed follow-up must not discard an already confirmed result.
      if (request === revision && !reader.snapshot.delegations) {
        publish({ delegations: null, failed: true, retry: load });
      }
    }
  }

  active.add(reader);
  load();
  return reader;
}

function queryFor(api, address, read) {
  function findReader() {
    for (const reader of active) {
      if (
        reader.api === api &&
        reader.address === address &&
        reader.read === read
      )
        return reader;
    }
  }
  return {
    getSnapshot: () => findReader()?.snapshot ?? waiting,
    subscribe(notify) {
      if (!api || !address) return () => {};
      const reader = findReader() ?? createReader(api, address, read);
      reader.listeners.add(notify);
      return () => {
        reader.listeners.delete(notify);
        if (!reader.listeners.size) reader.stop();
      };
    },
  };
}

export function useMyDelegations(api, read) {
  const address = useRealAddress();
  const query = useMemo(
    () => queryFor(api, address, read),
    [api, address, read],
  );
  const snapshot = useSyncExternalStore(
    query.subscribe,
    query.getSnapshot,
    () => waiting,
  );
  return address ? snapshot : disconnected;
}

export function useRefreshMyDelegations() {
  const address = useRealAddress();
  return useCallback(() => {
    for (const reader of active) {
      if (reader.address === address) reader.refresh();
    }
  }, [address]);
}
