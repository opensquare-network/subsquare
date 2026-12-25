// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { DelegatesRefreshProvider } from "./refreshContext";
import { useDelegatesData } from "./useDelegatesData";

vi.mock("next-common/components/profile/votingHistory/common", () => ({
  Referenda: "Referenda",
  Democracy: "Democracy",
}));
let root, container;
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

function List(props) {
  const { data, loading, error, retry } = useDelegatesData({
    ...props,
    tab: "Referenda",
  });
  if (error) return <button onClick={retry}>{error.message}</button>;
  return <output aria-busy={loading}>{data?.items[0]?.address}</output>;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

async function render(page, sort = "votes", pageSize) {
  await act(async () =>
    root.render(
      <DelegatesRefreshProvider>
        <List page={page} sort={sort} pageSize={pageSize} />
      </DelegatesRefreshProvider>,
    ),
  );
}

function response(address) {
  return { result: { items: [{ address }] } };
}

it("hides the previous page while the next request is pending", async () => {
  backendApi.fetch
    .mockResolvedValueOnce(response("first"))
    .mockReturnValueOnce(new Promise(() => {}));
  await render(1);
  expect(container.textContent).toBe("first");
  await render(2);
  expect(container.textContent).toBe("");
  expect(container.querySelector("output").getAttribute("aria-busy")).toBe(
    "true",
  );
});

it("keeps the latest page and sort when the earlier response arrives last", async () => {
  const first = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(response("second"));
  await render(1);
  await render(2, "participation", 24);
  expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
  expect(backendApi.fetch).toHaveBeenLastCalledWith(
    "delegation/referenda/delegates",
    { page: 2, pageSize: 24, sort: "participation_rate" },
    { signal: expect.any(AbortSignal) },
  );
  expect(container.textContent).toBe("second");
  await act(async () => first.resolve(response("first")));
  expect(container.textContent).toBe("second");
});

it("can retry a failed list without changing the query", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ error: { message: "Unavailable" } })
    .mockResolvedValueOnce(response("recovered"));
  await render(3, "");
  expect(container.textContent).toBe("Unavailable");
  await act(async () => container.querySelector("button").click());
  expect(backendApi.fetch).toHaveBeenLastCalledWith(
    "delegation/referenda/delegates",
    { page: 3, pageSize: 18, sort: "" },
    { signal: expect.any(AbortSignal) },
  );
  expect(container.textContent).toBe("recovered");
});

it("keeps the same read on unrelated route changes and refetches on page size changes", async () => {
  backendApi.fetch.mockResolvedValue(response("current"));
  await render(2);
  await render(2);
  expect(backendApi.fetch).toHaveBeenCalledExactlyOnceWith(
    "delegation/referenda/delegates",
    { page: 2, sort: "votes", pageSize: 18 },
    { signal: expect.any(AbortSignal) },
  );
  await render(2, "votes", 24);
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  expect(backendApi.fetch.mock.calls[1][1]).toEqual({
    page: 2,
    sort: "votes",
    pageSize: 24,
  });
});
