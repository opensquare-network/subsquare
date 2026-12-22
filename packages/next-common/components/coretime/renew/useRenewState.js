import { isNil } from "lodash-es";
import { useEffect, useState } from "react";
import { useContextPapiApi } from "next-common/context/papi";
import useCoretimeSale from "next-common/context/coretime/sale/provider";

export default function useRenewState(core) {
  const papi = useContextPapiApi();
  const when = useCoretimeSale()?.info?.regionBegin;
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    setQuote(null);
    if (!papi || isNil(core) || isNil(when)) {
      return;
    }

    let disposed = false;
    const subscription = papi.query.Broker.PotentialRenewals.watchValue(
      { core, when },
      { at: "best" },
    ).subscribe({
      next: ({ value }) => {
        if (disposed) return;
        setQuote(
          value?.completion?.type === "Complete"
            ? { papi, core, when, value }
            : null,
        );
      },
      error: (error) => {
        if (disposed) return;
        console.error("Failed to watch Coretime renewal:", error);
        setQuote(null);
      },
    });

    return () => {
      disposed = true;
      subscription.unsubscribe();
    };
  }, [papi, core, when]);

  // A new sale renders before the previous subscription is cleaned up.
  return quote &&
    quote.papi === papi &&
    quote.core === core &&
    quote.when === when
    ? quote.value
    : null;
}
