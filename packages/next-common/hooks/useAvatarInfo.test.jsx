// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Deferred } from "next-common/utils/deferred";
import useAvatarInfo, { refreshAvatar } from "./useAvatarInfo";

let root, container;
const renders = vi.fn();
const reply = (items) => ({ ok: true, json: async () => items });
const flush = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(500);
  });

function Avatar({ address }) {
  const [cid, hasAvatar] = useAvatarInfo(address);
  renders(address, cid);
  return <span>{hasAvatar ? cid : "-"}</span>;
}

async function show(...addresses) {
  await act(async () =>
    root.render(
      <>
        {addresses.map((address, index) => (
          <Avatar key={index} address={address} />
        ))}
      </>,
    ),
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_BACKEND_API_END_POINT", "https://example.test/");
  vi.stubGlobal("fetch", vi.fn());
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  renders.mockClear();
});

it("updates all copies of one address on publish and unset without rerendering another", async () => {
  fetch.mockResolvedValueOnce(
    reply([
      { address: "a", avatarCid: "1" },
      { address: "b", avatarCid: "2" },
    ]),
  );
  await show("a", "b", "a");
  await flush();
  expect(container.textContent).toBe("121");
  renders.mockClear();
  fetch.mockResolvedValueOnce(reply([{ address: "a", avatarCid: "3" }]));
  act(() => {
    void refreshAvatar("a");
  });
  await flush();
  expect(container.textContent).toBe("323");
  fetch.mockResolvedValueOnce(reply([]));
  act(() => {
    void refreshAvatar("a");
  });
  await flush();
  expect(container.textContent).toBe("-2-");
  expect(renders.mock.calls.every(([address]) => address === "a")).toBe(true);
  expect(
    fetch.mock.calls
      .slice(1)
      .map(([, opts]) => JSON.parse(opts.body).addresses),
  ).toEqual([["a"], ["a"]]);
});

it("never renders the previous address's avatar while switching", async () => {
  fetch.mockResolvedValueOnce(
    reply([{ address: "old", avatarCid: "old-cid" }]),
  );
  await show("old");
  await flush();
  renders.mockClear();
  await show("new");
  expect(renders).not.toHaveBeenCalledWith("new", "old-cid");
  await show(null);
  expect(container.textContent).toBe("-");
  fetch.mockResolvedValueOnce(
    reply([{ address: "new", avatarCid: "new-cid" }]),
  );
  await flush();
  expect(container.textContent).toBe("-");
});

it("ignores a late initial batch after refresh without losing the other address", async () => {
  const old = new Deferred();
  fetch.mockReturnValueOnce(old.promise);
  await show("x", "y");
  await flush();
  fetch.mockResolvedValueOnce(reply([{ address: "x", avatarCid: "fresh" }]));
  act(() => {
    void refreshAvatar("x");
  });
  await flush();
  expect(container.textContent).toBe("fresh-");
  await act(async () =>
    old.resolve(
      reply([
        { address: "x", avatarCid: "stale" },
        { address: "y", avatarCid: "other" },
      ]),
    ),
  );
  expect(container.textContent).toBe("freshother");
});

it("allows a refresh to be retried after a failed background request", async () => {
  fetch.mockResolvedValueOnce({ ok: false, status: 503 });
  await show("retry");
  await flush();
  expect(container.textContent).toBe("-");
  fetch.mockResolvedValueOnce(reply([{ address: "retry", avatarCid: "ok" }]));
  act(() => {
    void refreshAvatar("retry");
  });
  await flush();
  expect(container.textContent).toBe("ok");
});

it("clears a cached avatar after a failed refresh and retries on remount", async () => {
  fetch.mockResolvedValueOnce(
    reply([{ address: "remount", avatarCid: "old" }]),
  );
  await show("remount");
  await flush();
  expect(container.textContent).toBe("old");
  fetch.mockResolvedValueOnce({ ok: false, status: 503 });
  act(() => {
    void refreshAvatar("remount");
  });
  await flush();
  expect(container.textContent).toBe("-");
  await show();
  fetch.mockResolvedValueOnce(
    reply([{ address: "remount", avatarCid: "updated" }]),
  );
  await show("remount");
  await flush();
  expect(container.textContent).toBe("updated");
});
