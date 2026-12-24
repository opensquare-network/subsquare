import { expect, it, vi } from "vitest";
import { meterStorage } from "./storageMeter.mjs";

it("counts storage requests separately from root checks, scans and values", () => {
  const send = vi.fn();
  const meter = meterStorage(() => ({ send }));
  const rpc = meter.provider(vi.fn());
  rpc.send({ method: "chainHead_v1_follow" });
  for (const [hash, types] of [
    ["a", ["hash"]],
    ["a", ["closestDescendantMerkleValue", "value"]],
    ["a", ["descendantsValues"]],
    ["b", ["closestDescendantMerkleValue"]],
  ]) {
    rpc.send({
      method: "chainHead_v1_storage",
      params: ["follow", hash, types.map((type) => ({ type }))],
    });
  }
  expect(send).toHaveBeenCalledTimes(5);
  expect(meter.stats).toMatchObject({
    requests: 4,
    queries: {
      hash: 1,
      closestDescendantMerkleValue: 2,
      descendantsValues: 1,
      value: 1,
    },
  });
});

it("counts storage item messages without retaining values or swallowing provider events", () => {
  let receive;
  const disconnect = vi.fn();
  const meter = meterStorage((notify) => {
    receive = notify;
    return { disconnect };
  });
  const listener = vi.fn();
  const rpc = meter.provider(listener);
  const message = {
    params: {
      result: {
        event: "operationStorageItems",
        items: [{ value: "0x1234" }, { value: "0xab" }],
      },
    },
  };
  receive({ id: 1, result: "subscription" });
  receive(message);
  rpc.disconnect();
  expect(listener).toHaveBeenCalledTimes(2);
  expect(listener).toHaveBeenLastCalledWith(message);
  expect(disconnect).toHaveBeenCalledOnce();
  expect(meter.stats.items).toBe(2);
  expect(meter.stats.jsonBytes).toBe(
    Buffer.byteLength(JSON.stringify(message)),
  );
  expect(JSON.stringify(meter.stats)).not.toContain("0x1234");
});
