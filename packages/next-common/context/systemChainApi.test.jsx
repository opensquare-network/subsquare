// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CoretimeApiProvider, { useCoretimeApi } from "./coretime/api";
import PeopleApiProvider, { usePeopleApi } from "./people/api";
import { getChainApi } from "next-common/utils/getChainApi";
import { ApiContext, RpcChainContext } from "./api/scope";

let chain, root, container;
vi.mock("./chain", () => ({ useChain: () => chain }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: (name) => ({
    endpoints: [{ url: name }, { url: `${name}-backup` }],
  }),
}));
vi.mock("next-common/utils/getChainApi", () => ({ getChainApi: vi.fn() }));

function Probe() {
  const people = usePeopleApi();
  const coretime = useCoretimeApi();
  return `${people?.name ?? "-"}/${coretime?.name ?? "-"}`;
}
function Popup() {
  return (
    <PeopleApiProvider>
      <CoretimeApiProvider>
        <Probe />
      </CoretimeApiProvider>
    </PeopleApiProvider>
  );
}
function makeApi(name) {
  return { name, disconnect: vi.fn().mockResolvedValue() };
}
async function show(view) {
  await act(async () => root.render(view));
  return container.textContent;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  chain = "polkadot";
  container = document.createElement("div");
  root = createRoot(container);
  getChainApi.mockImplementation(async ([name]) => makeApi(name));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("waits for the selected People node, follows its replacement and leaves Coretime independent", async () => {
  function scoped(api) {
    return (
      <RpcChainContext.Provider value="polkadot-people">
        <ApiContext.Provider value={api}>
          <Popup />
        </ApiContext.Provider>
      </RpcChainContext.Provider>
    );
  }
  const selected = makeApi("selected");
  expect(await show(scoped(null))).toBe("-/polkadot-coretime");
  expect(await show(scoped(selected))).toBe("selected/polkadot-coretime");
  expect(await show(scoped(null))).toBe("-/polkadot-coretime");
  expect(await show(scoped(makeApi("next")))).toBe("next/polkadot-coretime");
  await show(null);
  expect(selected.disconnect).not.toHaveBeenCalled();
  expect(getChainApi.mock.calls.map(([urls]) => urls[0])).toEqual([
    "polkadot-coretime",
  ]);
});

it("shares separate People and Coretime clients across two popups and Collectives", async () => {
  const both = "polkadot-people/polkadot-coretime";
  expect(
    await show(
      <>
        <Popup />
        <Popup />
      </>,
    ),
  ).toBe(both + both);
  expect(getChainApi).toHaveBeenCalledTimes(2);
  const apis = await Promise.all(getChainApi.mock.results.map((r) => r.value));
  chain = "collectives";
  expect(
    await show(
      <>
        <Popup />
      </>,
    ),
  ).toBe(both);
  expect(getChainApi).toHaveBeenCalledTimes(2);
  for (const api of apis) expect(api.disconnect).not.toHaveBeenCalled();
  await show(null);
  for (const api of apis) expect(api.disconnect).toHaveBeenCalledOnce();
});

it("closes a late Coretime connection without replacing the new chain", async () => {
  const pending = Promise.withResolvers();
  const stale = makeApi("old");
  getChainApi.mockImplementationOnce(() => pending.promise);
  expect(
    await show(
      <CoretimeApiProvider>
        <Probe />
      </CoretimeApiProvider>,
    ),
  ).toBe("-/-");
  chain = "kusama";
  expect(
    await show(
      <CoretimeApiProvider>
        <Probe />
      </CoretimeApiProvider>,
    ),
  ).toBe("-/kusama-coretime");
  await act(async () => pending.resolve(stale));
  expect(container.textContent).toBe("-/kusama-coretime");
  expect(stale.disconnect).toHaveBeenCalledOnce();
});

it("clears unsupported Coretime connections and keeps the appropriate People endpoint", async () => {
  await show(<Popup />);
  chain = "westend";
  expect(await show(<Popup />)).toBe("westend-people/-");
  chain = "paseo";
  expect(await show(<Popup />)).toBe("paseo-people/-");
  expect(getChainApi).toHaveBeenCalledTimes(4);
});

it("retries a stalled Coretime node without reconnecting People", async () => {
  vi.useFakeTimers();
  const slow = Promise.withResolvers();
  getChainApi.mockImplementation(async ([url]) =>
    url === "polkadot-coretime" ? slow.promise : makeApi(url),
  );
  expect(await show(<Popup />)).toBe("polkadot-people/-");
  await act(async () => vi.advanceTimersByTimeAsync(20000));
  expect(container.textContent).toBe(
    "polkadot-people/polkadot-coretime-backup",
  );
  expect(getChainApi).toHaveBeenCalledTimes(3);
  const oldApi = makeApi("stale");
  await act(async () => slow.resolve(oldApi));
  expect(oldApi.disconnect).toHaveBeenCalledOnce();
  expect(container.textContent).toBe(
    "polkadot-people/polkadot-coretime-backup",
  );
});

it("cancels unfinished connections when the popup closes", async () => {
  getChainApi.mockImplementation(() => new Promise(() => {}));
  await show(<Popup />);
  await show(null);
  expect(getChainApi).toHaveBeenCalledTimes(2);
  for (const [, , signal] of getChainApi.mock.calls)
    expect(signal.aborted).toBe(true);
});
