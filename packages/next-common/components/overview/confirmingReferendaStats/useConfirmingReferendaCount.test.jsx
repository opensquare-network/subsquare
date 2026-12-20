// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import useConfirmingReferendaCount from "./useConfirmingReferendaCount";

let root, view;

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

function Probe() {
  view = useConfirmingReferendaCount();
  return null;
}

async function render() {
  await act(async () => {
    root.render(<Probe />);
  });
}

async function remount() {
  act(() => root.unmount());
  root = createRoot(document.createElement("div"));
  await render();
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("distinguishes loading, confirmed zero and a loaded count", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  await render();
  expect(view).toMatchObject({ value: null, loading: true, failed: false });

  await act(async () => pending.resolve({ result: { confirmingCount: 0 } }));
  expect(view).toMatchObject({ value: 0, loading: false, failed: false });

  backendApi.fetch.mockResolvedValueOnce({ result: { confirmingCount: 3 } });
  await remount();
  expect(view).toMatchObject({ value: 3, loading: false, failed: false });
});

it("reports backend and network errors as failed instead of zero", async () => {
  backendApi.fetch.mockResolvedValueOnce({ error: { message: "offline" } });
  await render();
  expect(view).toMatchObject({ value: null, loading: false, failed: true });

  backendApi.fetch.mockRejectedValueOnce(new Error("offline"));
  await remount();
  expect(view).toMatchObject({ value: null, loading: false, failed: true });
});
