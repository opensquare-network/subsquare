import { addressKey } from "next-common/utils/isSameAddress";

// Match the owner before decoding hashes, lengths and amounts for the UI.
export default function selectDeposits(address, legacy, modern, read, format) {
  const target = addressKey(address);
  const owners = new Map();
  const old = [];
  const requested = [];
  const unrequested = [];

  function collect(entries, method) {
    for (const entry of entries ?? []) {
      const info = read(entry, method);
      if (!info) continue;

      const { depositor } = info;
      if (!owners.has(depositor)) {
        owners.set(depositor, addressKey(depositor) === target);
      }
      if (!owners.get(depositor)) continue;

      const item = { ...format(entry, info, method), method, depositor };
      if (method === "statusFor") old.push(item);
      else if (info.requested) requested.push(item);
      else unrequested.push(item);
    }
  }

  collect(legacy, "statusFor");
  collect(modern, "requestStatusFor");

  // The ten-row preview relies on the old prepend order for requested tickets.
  return old.concat(requested.reverse(), unrequested);
}
