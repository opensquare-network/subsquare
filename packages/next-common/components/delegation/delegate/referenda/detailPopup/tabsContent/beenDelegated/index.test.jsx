// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import Received from "./index";

let api, root;
const tracks = [{ id: 0 }];
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ tracks }),
}));
vi.mock("next-common/context/chain", () => ({ useChainSettings: () => ({}) }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: async () => ({ result: [] }) },
}));
vi.mock("next-common/utils", () => ({
  isSameAddress: (a, b) => a === b,
  toPrecision: String,
}));
vi.mock("@osn/icons/subsquare", () => ({ SystemMenu: () => "Details" }));
vi.mock("next-common/components/dataList", () => ({
  default: ({ rows }) => rows?.[0]?.at(-1),
}));
vi.mock("next-common/components/popup/wrapper/Popup", () => ({
  default: ({ children, extra }) => (
    <section>
      {extra}
      {children}
    </section>
  ),
}));
vi.mock("next-common/components/referenda/track/trackTag", () => ({
  default: () => null,
}));
vi.mock("next-common/components/valueDisplay", () => ({ default: () => null }));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));
vi.mock("./info", () => ({ default: () => null }));
vi.mock("./delegatorList", () => ({
  default: ({ delegators }) => delegators[0]?.delegator,
}));

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("rechecks stale details on open and refreshes the displayed track even within the TTL", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  vi.useFakeTimers();
  const container = document.createElement("div");
  root = createRoot(container);
  let account = "first";
  const entriesPaged = vi.fn(async ({ startKey }) =>
    startKey
      ? []
      : [
          [
            Object.assign(new Uint8Array([1]), {
              args: [account, { toNumber: () => 0 }],
            }),
            {
              isDelegating: true,
              asDelegating: {
                conviction: { toNumber: () => 1 },
                toJSON: () => ({
                  target: "A",
                  balance: "5",
                  conviction: "Locked1x",
                }),
              },
            },
          ],
        ],
  );
  api = {
    rpc: {},
    query: { convictionVoting: { votingFor: { entriesPaged } } },
  };
  await act(async () => root.render(<Received delegate={{ address: "A" }} />));
  vi.advanceTimersByTime(61_000);
  expect(entriesPaged).toHaveBeenCalledTimes(2);
  account = "second";
  const details = [...container.querySelectorAll("button")].find(
    (el) => el.textContent === "Details",
  );
  await act(async () => details.click());
  expect
    .soft(container.querySelector("section").textContent)
    .toContain("second");
  account = "third";
  const refresh = container.querySelector("section button");
  expect(refresh).toBeTruthy();
  await act(async () => refresh.click());
  expect(container.querySelector("section").textContent).toContain("third");
  expect(entriesPaged).toHaveBeenCalledTimes(6);
  entriesPaged.mockRejectedValueOnce(new Error("offline"));
  await act(async () => refresh.click());
  expect(container.querySelector("section")?.textContent).toContain("third");
  expect(refresh.textContent).toContain("Retry");
  account = "fourth";
  await act(async () => refresh.click());
  expect(container.querySelector("section").textContent).toContain("fourth");
});
