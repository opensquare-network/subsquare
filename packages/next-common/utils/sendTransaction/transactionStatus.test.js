import { expect, it, vi } from "vitest";
import {
  createSendTxEventHandler,
  sendSubstrateTx,
  signAndSendSubstrateTx,
} from "./sendSubstrateTx";

const event = (section, method, ...data) => ({
  event: { section, method, data },
});
const error = { type: "BadOrigin" };
const success = event("system", "ExtrinsicSuccess");
const included = { isInBlock: true, asInBlock: "block" };
const finalized = { isFinalized: true, asFinalized: "final" };
function observe() {
  const callbacks = {
    onInBlock: vi.fn(),
    onFinalized: vi.fn(),
    onError: vi.fn(),
    unsub: vi.fn(),
    onSubmitted: vi.fn(),
  };
  return { ...callbacks, notify: createSendTxEventHandler(callbacks) };
}
it.each([
  ["system failure", event("system", "ExtrinsicFailed", error), "failed"],
  [
    "proxy failure",
    event("proxy", "ProxyExecuted", { isErr: true, asErr: error }),
    "failed",
  ],
  [
    "multisig failure",
    event("multisig", "MultisigExecuted", 0, 0, 0, 0, {
      isErr: true,
      asErr: error,
    }),
    "failed",
  ],
  [
    "interrupted batch",
    event("utility", "BatchInterrupted", 1, error),
    "interrupted",
  ],
  ["failed item", event("utility", "ItemFailed", error), "partial"],
  [
    "batch with errors",
    event("utility", "BatchCompletedWithErrors"),
    "partial",
  ],
])("checks %s before a finalization-only callback", (_, failure, outcome) => {
  const watch = observe();
  watch.notify({
    status: finalized,
    events: [
      event("proxy", "ProxyExecuted", { isErr: false }),
      failure,
      success,
    ],
  });
  watch.notify({ status: finalized, events: [success] });
  expect(watch.onError).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ outcome }),
  );
  expect(watch.onInBlock).not.toHaveBeenCalled();
  expect(watch.onFinalized).not.toHaveBeenCalled();
  expect(watch.unsub).toHaveBeenCalledOnce();
});
it("reports the first failing index and keeps the dispatch error", () => {
  const watch = observe();
  const events = [
    event("utility", "BatchInterrupted", { toNumber: () => 2 }, error),
    success,
  ];
  watch.notify({ status: included, events });
  watch.notify({ status: finalized, events });
  expect(watch.onError).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      outcome: "interrupted",
      failedIndex: 2,
      message: expect.stringContaining("BadOrigin"),
    }),
  );
  expect(watch.onInBlock).not.toHaveBeenCalled();
  expect(watch.unsub).toHaveBeenCalledOnce();
});
it.each([
  ["isInvalid", "failed"],
  ["isDropped", "failed"],
  ["isUsurped", "unknown"],
  ["isFinalityTimeout", "unknown"],
])("settles %s once", (flag, outcome) => {
  const watch = observe();
  watch.notify({ status: { [flag]: true } });
  watch.notify({ status: included, events: [success] });
  expect(watch.onError).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ outcome }),
  );
  expect(watch.onInBlock).not.toHaveBeenCalled();
  expect(watch.unsub).toHaveBeenCalledOnce();
});
it("does not confirm an unreadable receipt", () => {
  const watch = observe();
  watch.notify({
    status: included,
    internalError: Error("could not fetch events"),
  });
  expect(watch.onError).toHaveBeenCalledWith(
    expect.objectContaining({ outcome: "unknown" }),
  );
  expect(watch.onInBlock).not.toHaveBeenCalled();
});
it("does not treat an empty execution result as a confirmed transaction", () => {
  const watch = observe();
  watch.notify({ status: included, events: [] });
  expect(watch.onError).toHaveBeenCalledWith(
    expect.objectContaining({ outcome: "unknown" }),
  );
  expect(watch.onInBlock).not.toHaveBeenCalled();
});
it("never reports a late finalized failure as success", () => {
  const watch = observe();
  watch.notify({ status: included, events: [success] });
  watch.notify({
    status: finalized,
    events: [event("utility", "BatchInterrupted", 0, error)],
  });
  expect(watch.onError).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ failedIndex: 0 }),
  );
  expect(watch.onInBlock).toHaveBeenCalledOnce();
  expect(watch.onFinalized).not.toHaveBeenCalled();
});
it("does not convert unsubscribe failures into transaction failures", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const watch = observe();
  try {
    await sendSubstrateTx({
      ...watch,
      tx: {
        send: async (notify) => {
          notify({ status: finalized, events: [success] });
          return async () => {
            throw Error("connection closed");
          };
        },
      },
    });
    expect(log).toHaveBeenCalledOnce();
    expect(watch.onFinalized).toHaveBeenCalledOnce();
    expect(watch.onError).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});
it("ignores intermediate and duplicate results and uses the finalized hash", () => {
  const watch = observe();
  watch.notify({ status: { isReady: true } });
  watch.notify({ status: { isBroadcast: true } });
  expect(watch.onInBlock).not.toHaveBeenCalled();
  for (const status of [included, included, finalized, finalized])
    watch.notify({ status, events: [success] });
  expect(watch.onInBlock).toHaveBeenCalledOnce();
  expect(watch.onFinalized).toHaveBeenCalledExactlyOnceWith({
    events: [success],
    blockHash: "final",
  });
  expect(watch.onError).not.toHaveBeenCalled();
  expect(watch.unsub).toHaveBeenCalledOnce();
});
it("reports inclusion once if the first successful receipt is final", () => {
  const watch = observe();
  watch.notify({ status: finalized, events: [success] });
  expect(watch.onInBlock).toHaveBeenCalledOnce();
  expect(watch.onFinalized).toHaveBeenCalledOnce();
});
it.each(["send", "signAndSend"])(
  "handles an early %s failure before the unsubscribe function arrives",
  async (method) => {
    const watch = observe(),
      stop = vi.fn();
    const tx = {
      [method]: async (...args) => {
        const notify = args.at(-1);
        notify({
          status: included,
          events: [event("system", "ExtrinsicFailed", error)],
        });
        notify({ status: finalized, events: [success] });
        return stop;
      },
    };
    const send = method === "send" ? sendSubstrateTx : signAndSendSubstrateTx;
    await send({
      ...watch,
      tx,
      api: { query: { system: { account: async () => ({ nonce: 1 }) } } },
    });
    expect(watch.onError).toHaveBeenCalledOnce();
    expect(watch.onSubmitted).not.toHaveBeenCalled();
    expect(watch.onFinalized).not.toHaveBeenCalled();
    expect(stop).toHaveBeenCalledOnce();
  },
);
it("orders early successful callbacks and releases the late handle", async () => {
  const order = [];
  await sendSubstrateTx({
    tx: {
      send: async (notify) => {
        notify({ status: finalized, events: [success] });
        return () => order.push("stop");
      },
    },
    onSubmitted: () => order.push("submitted"),
    onInBlock: () => order.push("included"),
    onFinalized: () => order.push("finalized"),
  });
  expect(order).toEqual(["submitted", "included", "finalized", "stop"]);
});
it("ignores notifications after the transport rejects", async () => {
  const watch = observe();
  let notify;
  await sendSubstrateTx({
    ...watch,
    tx: {
      send: async (cb) => {
        notify = cb;
        throw Error("offline");
      },
    },
  });
  notify({ status: included, events: [success] });
  expect(watch.onError).toHaveBeenCalledOnce();
  expect(watch.onInBlock).not.toHaveBeenCalled();
});
