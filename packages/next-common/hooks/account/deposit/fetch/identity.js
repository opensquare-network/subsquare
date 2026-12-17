import { useEffect, useState } from "react";
import { useContextApi } from "next-common/context/api";

const EMPTY_IDENTITY_DEPOSIT = {
  identityName: "",
  identityDeposit: null,
  subsDeposit: null,
  subs: null,
  identityLoaded: false,
  subsLoaded: false,
  error: null,
};

export default function useSubscribeIdentityDeposit(address, reloadKey = 0) {
  const api = useContextApi();
  const hasIdentityOf = !!api?.query?.identity?.identityOf;
  const hasSubsOf = !!api?.query?.identity?.subsOf;
  const supported = !!(address && hasIdentityOf && hasSubsOf);
  const [state, setState] = useState({
    address: null,
    ...EMPTY_IDENTITY_DEPOSIT,
  });

  useEffect(() => {
    if (!supported) {
      setState({ address: address ?? null, ...EMPTY_IDENTITY_DEPOSIT });
      return undefined;
    }

    const identityQuery = api.query.identity;
    let cancelled = false;
    let unsubIdentity = null;
    let unsubSubs = null;
    setState({ address, ...EMPTY_IDENTITY_DEPOSIT });

    const update = (patch) => {
      if (cancelled) {
        return;
      }
      setState((previous) => {
        const base =
          previous.address === address
            ? previous
            : { address, ...EMPTY_IDENTITY_DEPOSIT };
        return { ...base, ...patch };
      });
    };

    const onIdentity = (identity) => {
      if (cancelled) {
        return;
      }
      if (!identity || identity.isNone) {
        update({ identityName: "", identityDeposit: 0, identityLoaded: true });
        return;
      }
      const unwrapped = identity.unwrap();
      const identityOf = Array.isArray(unwrapped) ? unwrapped[0] : unwrapped;
      update({
        identityName: identityOf?.info?.display?.asRaw?.toHuman?.() || "",
        identityDeposit: identityOf?.deposit?.toString() || "0",
        identityLoaded: true,
      });
    };

    const onSubs = async (subs) => {
      if (cancelled) {
        return;
      }
      const subsDeposit = subs?.[0]?.toString?.() || "0";
      const subAccounts = subs?.[1] || [];
      if (!subAccounts.length) {
        update({ subsDeposit: "0", subs: [], subsLoaded: true });
        return;
      }

      let supers;
      try {
        supers = await identityQuery.superOf?.multi?.(subAccounts);
      } catch (error) {
        update({ subsDeposit, subs: [], subsLoaded: true, error });
        return;
      }
      if (cancelled) {
        return;
      }

      const normalizedSubs = subAccounts.map((sub, index) => {
        const superOf = supers?.[index];
        const name = superOf?.isSome
          ? superOf.unwrap()?.[1]?.asRaw?.toHuman?.()
          : undefined;
        return [sub.toJSON(), name];
      });
      update({ subsDeposit, subs: normalizedSubs, subsLoaded: true });
    };

    const keepUnsubscriber = (unsub, assign) => {
      if (cancelled) {
        unsub?.();
        return;
      }
      assign(unsub);
    };

    try {
      identityQuery
        .identityOf(address, onIdentity)
        .then((unsub) =>
          keepUnsubscriber(unsub, (value) => (unsubIdentity = value)),
        )
        .catch((error) => update({ error, identityLoaded: true }));
      identityQuery
        .subsOf(address, onSubs)
        .then((unsub) =>
          keepUnsubscriber(unsub, (value) => (unsubSubs = value)),
        )
        .catch((error) => update({ error, subsLoaded: true }));
    } catch (error) {
      update({ error, identityLoaded: true, subsLoaded: true });
    }

    return () => {
      cancelled = true;
      unsubIdentity?.();
      unsubSubs?.();
    };
  }, [api, address, supported, reloadKey]);

  const current = state.address === (address ?? null);
  const values = supported && current ? state : { ...EMPTY_IDENTITY_DEPOSIT };
  const loading =
    supported && (!current || !values.identityLoaded || !values.subsLoaded);

  return {
    identityName: values.identityName,
    identityDeposit: values.identityDeposit,
    subsDeposit: values.subsDeposit,
    subs: values.subs,
    loading,
    error: values.error,
  };
}
