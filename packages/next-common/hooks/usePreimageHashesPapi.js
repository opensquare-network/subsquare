import { useEffect, useMemo, useReducer, useState } from "react";
import { preImagesTriggerSelector } from "next-common/store/reducers/preImagesSlice";
import { useContextPapiApi } from "next-common/context/papi";
import { useSelector } from "react-redux";
import { createCombinedHashes } from "./usePreimageHashesCommon";
import { isNil } from "lodash-es";

const emptyHashes = [];
const papiMethodMap = {
  statusFor: "StatusFor",
  requestStatusFor: "RequestStatusFor",
};

function normalizeVariantName(type) {
  if (!type) {
    return null;
  }

  return `${type.charAt(0).toLowerCase()}${type.slice(1)}`;
}

function normalizePrimitiveValue(value) {
  if (isNil(value)) {
    return value;
  }

  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value.asHex === "function") {
    return value.asHex();
  }

  if (typeof value.toHex === "function") {
    return value.toHex();
  }

  if (typeof value.toJSON === "function") {
    try {
      return normalizePapiValue(value.toJSON());
    } catch {
      // Fall through to string conversion.
    }
  }

  if (typeof value.toString === "function") {
    const stringifiedValue = value.toString();
    if (stringifiedValue !== "[object Object]") {
      return stringifiedValue;
    }
  }

  return value;
}

function normalizePapiValue(value) {
  const primitiveValue = normalizePrimitiveValue(value);
  if (primitiveValue !== value) {
    return primitiveValue;
  }

  if (Array.isArray(value)) {
    return value.map(normalizePapiValue);
  }

  if (!value || typeof value !== "object") {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, entryValue]) => [
      key,
      normalizePapiValue(entryValue),
    ]),
  );
}

function normalizeTupleValue(value) {
  const normalizedValue = normalizePapiValue(value);
  return Array.isArray(normalizedValue) ? normalizedValue : [];
}

function normalizePapiStatus(method, status) {
  if (!status) {
    return null;
  }

  const statusName = normalizeVariantName(status.type);
  if (!statusName) {
    return normalizePapiValue(status);
  }

  const normalizedValue = normalizePapiValue(status.value ?? {});
  const deposit =
    method === "statusFor" ? normalizeTupleValue(normalizedValue.deposit) : [];
  const ticket =
    method === "requestStatusFor"
      ? normalizeTupleValue(
          normalizedValue.ticket ??
            normalizedValue.maybeTicket ??
            normalizedValue.maybe_ticket,
        )
      : [];

  return {
    [statusName]: {
      ...normalizedValue,
      deposit,
      ticket,
    },
  };
}

function normalizePapiHash(value) {
  const normalizedValue = normalizePrimitiveValue(value);
  return typeof normalizedValue === "string"
    ? normalizedValue
    : String(normalizedValue);
}

export function usePapiPreimageHashesCommon(method) {
  const trigger = useSelector(preImagesTriggerSelector);
  const papi = useContextPapiApi();
  const source = useMemo(() => ({ papi, method }), [papi, method]);
  const [attempt, retry] = useReducer((value) => value + 1, 0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!source.papi) return;

    let cancelled = false;
    const storageName = papiMethodMap[source.method];
    const request = { source, trigger, attempt };
    async function load() {
      try {
        const storage = source.papi.query?.Preimage?.[storageName];
        const entries =
          typeof storage?.getEntries === "function"
            ? await storage.getEntries()
            : [];
        if (cancelled) return;
        const hashes = (entries || []).map(({ keyArgs, value }) => [
          normalizePapiHash(keyArgs?.[0]),
          normalizePapiStatus(source.method, value),
        ]);
        setResult({ ...request, hashes });
      } catch (error) {
        if (cancelled) return;
        // The unsafe PAPI proxy also exposes storage absent from the runtime.
        if (
          error?.message ===
          `Runtime entry Storage(Preimage.${storageName}) not found`
        ) {
          setResult({ ...request, hashes: emptyHashes });
          return;
        }
        setResult((previous) => ({
          ...request,
          hashes: previous?.source === source ? previous.hashes : undefined,
          error: error || new Error("Unable to load preimages"),
        }));
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [source, trigger, attempt]);

  const current = result?.source === source ? result : null;
  const error =
    current?.trigger === trigger && current?.attempt === attempt
      ? current.error
      : null;
  return {
    hashes: current?.hashes ?? emptyHashes,
    loading: !current?.hashes && !error,
    error,
    retry,
  };
}

export function useOldPreimageHashesPapi() {
  return usePapiPreimageHashesCommon("statusFor");
}

export function usePreimageHashesPapi() {
  return usePapiPreimageHashesCommon("requestStatusFor");
}

export function useCombinedPreimageHashesPapi() {
  const oldStatus = useOldPreimageHashesPapi();
  const newStatus = usePreimageHashesPapi();
  const hashes = useMemo(
    () => createCombinedHashes(oldStatus.hashes, newStatus.hashes),
    [oldStatus.hashes, newStatus.hashes],
  );

  return {
    hashes,
    loading: !hashes.length && (oldStatus.loading || newStatus.loading),
    error: oldStatus.error || newStatus.error,
    retry() {
      if (oldStatus.error) oldStatus.retry();
      if (newStatus.error) newStatus.retry();
    },
  };
}
