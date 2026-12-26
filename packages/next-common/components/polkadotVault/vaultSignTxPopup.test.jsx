// @vitest-environment jsdom
import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { it, expect, vi, beforeEach, afterEach } from "vitest";
import VaultSignTxPopup from "./vaultSignTxPopup";

let root, controller, props, scan;
vi.mock("../popup/wrapper/Popup", () => ({
  default: ({ children }) => children,
}));
vi.mock("./displayPayloadAndScanContent", () => ({
  default: ({ onScan }) => {
    scan = onScan;
    return null;
  },
}));
vi.mock("next-common/utils/sendTransaction", async () =>
  vi.importActual("next-common/utils/sendTransaction/sendSubstrateTx"),
);

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  controller = new AbortController();
  props = {
    signal: controller.signal,
    signerAddress: "A",
    qrId: 1,
    api: {
      genesisHash: "hash",
      registry: { createType: () => ({ toU8a: () => new Uint8Array() }) },
    },
    tx: {
      signAsync: vi.fn((address, { signer }) =>
        signer.signPayload({ address, method: "0x00" }),
      ),
      send: vi.fn().mockResolvedValue(vi.fn()),
    },
    onStarted: vi.fn(),
    onError: vi.fn(),
    onSubmitted: vi.fn(),
    onClose: vi.fn(),
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
const show = () =>
  act(async () =>
    root.render(
      <StrictMode>
        <VaultSignTxPopup {...props} />
      </StrictMode>,
    ),
  );
it("never opens a signing request after the original popup closed while loading Vault", async () => {
  controller.abort();
  await show();
  expect(props.tx.signAsync).not.toHaveBeenCalled();
  expect(props.onClose).toHaveBeenCalledOnce();
});
it("discards an unscanned QR when the signer changes", async () => {
  await show();
  expect(props.tx.signAsync).toHaveBeenCalledOnce();
  expect(props.tx.signAsync.mock.calls[0][0]).toBe("A");
  await act(async () => controller.abort());
  await act(async () => scan({ signature: "late" }));
  expect(props.tx.send).not.toHaveBeenCalled();
  expect(props.onError).toHaveBeenCalledOnce();
  expect(props.onClose).toHaveBeenCalledOnce();
});
it("keeps the signed transaction after scanning and closes only once", async () => {
  await show();
  await act(async () => {
    scan({ signature: "approved" });
    controller.abort();
  });
  expect(props.tx.send).toHaveBeenCalledOnce();
  expect(props.onSubmitted).toHaveBeenCalledOnce();
  expect(props.onError).not.toHaveBeenCalled();
  expect(props.onClose).toHaveBeenCalledOnce();
});
