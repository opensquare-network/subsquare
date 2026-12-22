import React from "react";
import { renderToString } from "react-dom/server";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { expect, it, vi } from "vitest";
import MultisigManageNotification from "./index";

const viewer = vi.hoisted(() => ({}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => viewer.chain,
  useChainSettings: () => ({}),
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => viewer.address,
}));
vi.mock("next/navigation", () => ({ usePathname: () => viewer.path }));
vi.mock("next-common/services/multisig", () => ({}));
vi.mock("next-common/store/reducers/toastSlice", () => ({}));
vi.mock("next-common/utils/constants", () => ({ CACHE_KEY: {} }));
vi.mock("next-common/components/link", () => ({ default: () => null }));
vi.mock("./notification", () => ({ default: () => null }));

it.each([
  ["/coretime", "polkadot-coretime", "Alice"],
  ["/coretime/sales/30", "polkadot-coretime", null],
  ["/coretime/sales", "kusama-coretime", "Alice"],
  ["/people", "polkadot-people", null],
])("renders without a multisig reducer on %s", (path, chain, address) => {
  Object.assign(viewer, { path, chain, address });
  // The nested store on these pages only contains common reducers.
  const store = configureStore({ reducer: { chain: () => ({ chain }) } });
  const html = renderToString(
    <Provider store={store}>
      <MultisigManageNotification />
    </Provider>,
  );
  expect(html).toBe("");
});
