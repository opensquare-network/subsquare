import { useCallback } from "react";
import { useSelector, useStore } from "react-redux";
import { useChain } from "next-common/context/chain";
import {
  fetchMyMultisigs,
  fetchMyMultisigsCount,
  selectMultisig,
} from "next-common/store/reducers/multisigSlice";
import getChainSettings from "next-common/utils/consts/settings";
import { defaultBlockTime } from "next-common/utils/constants";
import useRealAddress from "next-common/utils/hooks/useRealAddress";

const rounds = 10;
const active = new WeakMap();

// Finalization can arrive after the signing popup closes. The account in the
// store owns the refresh until it changes, even on a return to the same address.
function refresh(store, owner) {
  const current = () => store.getState().multisig;
  if (!owner || current().owner !== owner) return;
  const extend = active.get(store);
  if (extend) return extend();

  const { chain, address } = owner;
  const delay = getChainSettings(chain).blockTime || defaultBlockTime;
  const controller = new AbortController();
  const { signal } = controller;
  let remaining = rounds;
  let timer;
  active.set(store, () => {
    // A later transaction can arrive while the last round is still in flight.
    if (!remaining) timer = setTimeout(run, delay);
    remaining = rounds - 1;
  });
  const unsubscribe = store.subscribe(check);
  function check() {
    const state = current();
    if (
      state.owner !== owner ||
      (!remaining && !state.listRequest && !state.countRequest)
    )
      stop();
  }
  function stop() {
    unsubscribe();
    clearTimeout(timer);
    active.delete(store);
    controller.abort();
  }
  function run() {
    const { page, pageSize, listRequest, countRequest } = current();
    // A slow history read should neither overlap itself nor block count updates.
    if (!listRequest)
      store.dispatch(fetchMyMultisigs(chain, address, page, pageSize, signal));
    if (!countRequest)
      store.dispatch(fetchMyMultisigsCount(chain, address, signal));
    if (signal.aborted) return;
    remaining--;
    if (remaining) timer = setTimeout(run, delay);
    else check();
  }
  run();
}

export default function useMultisigRefresh() {
  const store = useStore();
  const chain = useChain();
  const address = useRealAddress();
  const owner = useSelector(
    (state) => selectMultisig(state, chain, address).owner,
  );
  return useCallback(() => refresh(store, owner), [store, owner]);
}
