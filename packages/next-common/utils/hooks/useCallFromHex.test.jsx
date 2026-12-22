// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { u8aToHex } from "@polkadot/util";
import useCallFromHex from "./useCallFromHex";

let root, api, renders;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));

function connection() {
  return {
    registry: {
      createType: vi.fn((type, bytes) => ({
        type,
        toHex: () => u8aToHex(bytes),
      })),
    },
  };
}
function Probe({ hex }) {
  renders.push(useCallFromHex(hex));
  return null;
}
function show(hex) {
  renders = [];
  act(() => root.render(<Probe hex={hex} />));
  return renders[0];
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = connection();
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("decodes once per input and keeps the current Call stable", () => {
  const first = show("0x012A");
  expect(first.call?.toHex()).toBe("0x012a");
  expect(show("0x012A").call).toBe(first.call);
  expect(api.registry.createType).toHaveBeenCalledExactlyOnceWith(
    "Call",
    new Uint8Array([1, 42]),
  );
  expect(show("0x0203").call?.toHex()).toBe("0x0203");
});

it.each(["", undefined, "0x", "0x1", "0xxyz0"])(
  "drops the previous Call immediately for %s",
  (hex) => {
    show("0x0102");
    expect(show(hex)).toEqual({ call: null, isLoading: false });
    expect(api.registry.createType).toHaveBeenCalledOnce();
  },
);

it("never exposes the previous registry's Call during reconnect", () => {
  show("0x0102");
  const old = renders.at(-1).call;
  api = null;
  expect(show("0x0102")).toEqual({ call: null, isLoading: true });
  api = connection();
  const next = show("0x0102");
  expect(next.call).not.toBe(old);
  expect(next.call.toHex()).toBe("0x0102");
});

it("rejects failed and partial decodes and can recover", () => {
  show("0x0102");
  api.registry.createType
    .mockImplementationOnce(() => {
      throw Error("unknown call");
    })
    .mockReturnValueOnce({ toHex: () => "0x0102" });
  expect(show("0x1234")).toEqual({ call: null, isLoading: false });
  expect(show("0x0102ff").call).toBeNull();
  expect(show("0102").call.toHex()).toBe("0x0102");
});
