import { createClient } from "polkadot-api";
import { expect, it, vi } from "vitest";

// Reproduce a timeout during the first chainHead header/storage reads. Keep
// the real PAPI client here so a dependency upgrade can replace the Yarn patch.
it("does not retry a pending chainHead request after the client is destroyed", async () => {
  vi.useFakeTimers();
  const messages = [];
  let receive;
  const client = createClient((onMessage) => {
    receive = onMessage;
    return { send: (message) => messages.push(message), disconnect: vi.fn() };
  });
  try {
    const follow = messages.find(
      ({ method }) => method === "chainHead_v1_follow",
    );
    receive({ jsonrpc: "2.0", id: follow.id, result: "subscription" });
    receive({
      jsonrpc: "2.0",
      method: "chainHead_v1_followEvent",
      params: {
        subscription: "subscription",
        result: { event: "initialized", finalizedBlockHashes: ["0x01"] },
      },
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(
      messages.some(({ method }) => method === "chainHead_v1_header"),
    ).toBe(true);
  } finally {
    client.destroy();
    try {
      await vi.advanceTimersByTimeAsync(1000);
    } finally {
      vi.useRealTimers();
    }
  }
  expect(
    messages.filter(({ method }) => method === "chainHead_v1_follow"),
  ).toHaveLength(1);
});
