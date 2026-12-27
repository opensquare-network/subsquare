// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import useTxSubmission from "./useTxSubmission";
import TxSubmissionButton from "./txSubmissionButton";
import { useSendTransaction } from "next-common/hooks/useSendTransaction";
import { batchCallbacks } from "next-common/utils/sendTransaction/batchCallbacks";
import { filterConvictionVotingTracks } from "next-common/utils/convictionVotingBatch";

let api, signer, setup, build, root, controller, el, calls, options;
const noop = () => {};
const wrap = vi.fn(),
  buildPayload = vi.fn(),
  signWcTx = vi.fn(),
  sendVaultTx = vi.fn(),
  sendSignet = vi.fn(),
  refreshMultisig = vi.fn();
vi.mock("next-common/components/popupWithSigner/context", () => ({
  useSignerAccount: () => signer,
  useFeeAssetConfig: () => ({}),
  useSetSigner: () => setup,
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/popup", () => ({ usePopupOnClose: () => noop }));
vi.mock("next-common/components/watchOnly/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/utils", () => ({ cn: () => "" }));
vi.mock("@osn/icons/subsquare", () => ({ SystemLoading: () => null }));
vi.mock("next-common/context/connectedAccount", () => ({
  useIsWatchOnly: () => false,
}));
vi.mock("next-common/context/polkadotVault/vaultSignerProvider", () => ({
  useVaultSigner: () => ({ sendVaultTx }),
}));
vi.mock("next-common/context/walletconnect", () => ({
  useWalletConnect: () => ({ signWcTx }),
}));
vi.mock("next-common/context/signet", () => ({
  useSignetSdk: () => ({ sdk: { send: sendSignet } }),
}));
vi.mock("next-common/hooks/useWalletConnectBuildPayload", () => ({
  useWalletConnectBuildPayload: () => buildPayload,
}));
vi.mock("next-common/utils/sendTransaction/retainSubmittedApi", () => ({
  default: () => noop,
}));
vi.mock("next-common/utils/shouldSendEvmTx", () => ({ default: () => false }));
vi.mock("next-common/utils/watchOnly", () => ({
  WATCH_ONLY_TOOLTIP_TEXT: "read only",
}));
vi.mock("next-common/utils/isHydradx", () => ({ default: () => false }));
vi.mock("next-common/utils/hydradx", () => ({ HydradxAssets: {} }));
vi.mock("next-common/components/multisigs/useMultisigRefresh", () => ({
  default: () => refreshMultisig,
}));
vi.mock("react-redux", () => ({ useDispatch: () => noop }));
vi.mock("next-common/store/reducers/toastSlice", () =>
  Object.fromEntries(
    [
      "newToastId",
      "newPendingToast",
      "newErrorToast",
      "newSuccessToast",
      "removeToast",
      "updatePendingToast",
      "newWarningToast",
    ].map((k) => [k, () => k]),
  ),
);
vi.mock("next-common/utils/sendTransaction", async () => ({
  ...(await vi.importActual(
    "next-common/utils/sendTransaction/sendSubstrateTx",
  )),
  ...(await vi.importActual("next-common/utils/sendTransaction/sendSignetTx")),
  wrapTransaction: (...args) => wrap(...args),
}));
function Probe() {
  controller = useTxSubmission({ getTxFunc: build, ...options });
  return (
    <button
      disabled={controller.isSubmitting || controller.isWrapping}
      onClick={controller.doSubmit}
    >
      Confirm
    </button>
  );
}
const show = () => act(async () => root.render(<Probe />));
const click = () => act(async () => el.querySelector("button").click());
const tx = (id) => ({
  signAndSend: async (address, opts, notify) => {
    calls.push({ address, id, notify });
    return vi.fn();
  },
});
const successEvents = [
  { event: { section: "system", method: "ExtrinsicSuccess" } },
];
const included = {
  events: successEvents,
  status: { isInBlock: true, asInBlock: "0xbeef" },
};
const event = (section, method, data = []) => ({
  event: { section, method, data },
});
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  el = document.createElement("div");
  root = createRoot(el);
  api = { query: { system: { account: async () => ({ nonce: 1 }) } } };
  signer = { address: "A", realAddress: "A", meta: { source: "polkadot-js" } };
  wrap.mockImplementation(async (api, tx) => tx);
  setup = vi.fn(async () => {});
  build = vi.fn(async () => tx(1));
  calls = [];
  options = {
    onCancelled: vi.fn(),
    onSubmitted: vi.fn(),
    onInBlock: vi.fn(),
    onFinalized: vi.fn(),
    onTxError: vi.fn(),
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
it("never opens a wallet on a failed or incomplete voting preflight and allows a manual retry", async () => {
  const multi = vi
    .fn()
    .mockRejectedValueOnce(new Error("RPC unavailable"))
    .mockResolvedValueOnce([{ isDelegating: true }])
    .mockResolvedValueOnce([{ isCasting: true }, { isDelegating: true }]);
  api.query.convictionVoting = { votingFor: { multi } };
  build.mockImplementation(async () => {
    const ids = await filterConvictionVotingTracks(
      api,
      signer.realAddress,
      [1, 2],
      (voting) => voting.isDelegating,
    );
    return ids.map(tx);
  });
  await act(async () => root.render(<TxSubmissionButton getTxFunc={build} />));
  await click();
  await click();
  expect(el.querySelector("button").disabled).toBe(false);
  expect(wrap).not.toHaveBeenCalled();
  expect(setup).not.toHaveBeenCalled();
  expect(calls).toHaveLength(0);
  await click();
  expect(calls.map((c) => c.id)).toEqual([2]);
  await act(async () => calls[0].notify(included));
});

it("does not sign after dismissing a popup during construction", async () => {
  const pending = Promise.withResolvers();
  build.mockReturnValue(pending.promise);
  await show();
  await click();
  await act(async () => root.render(null));
  await act(async () => {
    pending.resolve(tx(1));
  });
  expect(calls).toHaveLength(0);
});
it("discards a pending transaction after switching accounts", async () => {
  const pending = Promise.withResolvers();
  build.mockReturnValue(pending.promise);
  await show();
  await click();
  signer = { ...signer, address: "B", realAddress: "B" };
  await show();
  await act(async () => {
    pending.resolve(tx(1));
  });
  expect(calls).toHaveLength(0);
});
it("stops a dismissed sequence without reporting all chunks submitted", async () => {
  build.mockResolvedValue([tx(1), tx(2)]);
  await show();
  await click();
  await act(async () => root.render(null));
  await act(async () => calls[0].notify(included));
  expect(calls).toHaveLength(1);
  expect(options.onSubmitted).not.toHaveBeenCalled();
  expect(options.onInBlock).toHaveBeenCalledOnce();
});
it("discards a late nonce from an old node", async () => {
  const pending = Promise.withResolvers();
  api.query.system.account = vi.fn(() => pending.promise);
  await show();
  await click();
  expect(api.query.system.account).toHaveBeenCalledOnce();
  api = { query: { system: { account: vi.fn() } } };
  await show();
  await act(async () => {
    pending.resolve({ nonce: 1 });
  });
  expect(calls).toHaveLength(0);
  expect(api.query.system.account).not.toHaveBeenCalled();
});
it("submits two chunks once in order after inclusion", async () => {
  build.mockResolvedValue([tx(1), tx(2)]);
  await show();
  await click();
  expect(calls).toHaveLength(1);
  await act(async () => calls[0].notify(included));
  expect(calls.map((c) => c.id)).toEqual([1, 2]);
  expect(options.onSubmitted).not.toHaveBeenCalled();
  await act(async () => calls[1].notify(included));
  expect(options.onSubmitted).toHaveBeenCalledOnce();
  expect(controller.isSubmitting).toBe(false);
});
it.each(["interrupted", "dropped", "dismissed", "success"])(
  "refreshes OpenGov after a %s sequence without prematurely closing the signer",
  async (outcome) => {
    const refresh = vi.fn(),
      success = vi.fn();
    Object.assign(options, batchCallbacks(refresh, success));
    build.mockResolvedValue([tx(1), tx(2), tx(3)]);
    await show();
    await click();
    await act(async () => calls[0].notify(included));
    await act(async () => calls[1].notify(included));
    expect(refresh).not.toHaveBeenCalled();
    expect(success).not.toHaveBeenCalled();
    await act(async () => {
      if (outcome === "dismissed") root.render(null);
      else if (outcome === "interrupted")
        calls[2].notify({
          ...included,
          events: [
            event("utility", "BatchInterrupted", [1, { type: "NotVoter" }]),
            ...successEvents,
          ],
        });
      else if (outcome === "dropped")
        calls[2].notify({ status: { isDropped: true } });
      else calls[2].notify(included);
    });
    expect(refresh).toHaveBeenCalledOnce();
    expect(success).toHaveBeenCalledTimes(outcome === "success" ? 1 : 0);
    expect(options.onSubmitted).toHaveBeenCalledTimes(
      outcome === "success" ? 1 : 0,
    );
  },
);
it.each(["BatchInterrupted", "BatchCompletedWithErrors"])(
  "refreshes the first partial chunk on %s without advancing",
  async (method) => {
    const refresh = vi.fn(),
      success = vi.fn();
    Object.assign(options, batchCallbacks(refresh, success));
    build.mockResolvedValue([tx(1), tx(2)]);
    await show();
    await click();
    await act(async () =>
      calls[0].notify({
        ...included,
        events: [
          event("utility", method, [1, { type: "NotVoter" }]),
          ...successEvents,
        ],
      }),
    );
    expect(refresh).toHaveBeenCalledOnce();
    expect(success).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
    expect(controller.isSubmitting).toBe(false);
  },
);
it("normal in-block system error stops a sequence", async () => {
  build.mockResolvedValue([tx(1), tx(2)]);
  await show();
  await click();
  await act(async () =>
    calls[0].notify({
      ...included,
      events: [event("system", "ExtrinsicFailed", [{ type: "Failed" }])],
    }),
  );
  expect(options.onTxError).toHaveBeenCalledOnce();
  expect(calls).toHaveLength(1);
  expect(controller.isSubmitting).toBe(false);
  expect(options.onSubmitted).not.toHaveBeenCalled();
});
it("refreshes again for a partial receipt received after dismissal", async () => {
  const refresh = vi.fn(),
    success = vi.fn();
  Object.assign(options, batchCallbacks(refresh, success));
  build.mockResolvedValue([tx(1), tx(2)]);
  await show();
  await click();
  await act(async () => calls[0].notify(included));
  await act(async () => root.render(null));
  expect(refresh).toHaveBeenCalledOnce();
  calls[1].notify({
    ...included,
    events: [
      event("utility", "BatchInterrupted", [1, { type: "NotVoter" }]),
      ...successEvents,
    ],
  });
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(success).not.toHaveBeenCalled();
});
it("reports the interrupted chunk and stops before the next signature", async () => {
  build.mockResolvedValue([tx(1), tx(2), tx(3)]);
  await show();
  await click();
  await act(async () => calls[0].notify(included));
  const events = [
    event("utility", "BatchInterrupted", [1, { type: "NotDelegating" }]),
    ...successEvents,
  ];
  await act(async () => {
    calls[1].notify({ ...included, events });
    calls[1].notify({ status: { isFinalized: true }, events });
  });
  expect(calls.map((c) => c.id)).toEqual([1, 2]);
  expect(options.onTxError).toHaveBeenCalledOnce();
  expect(options.onTxError).toHaveBeenCalledWith(
    expect.objectContaining({
      outcome: "interrupted",
      failedIndex: 1,
      transactionIndex: 1,
      transactionCount: 3,
    }),
  );
  expect(options.onInBlock).toHaveBeenCalledOnce();
  expect(options.onSubmitted).not.toHaveBeenCalled();
  expect(options.onFinalized).not.toHaveBeenCalled();
  expect(controller.isSubmitting).toBe(false);
  build.mockResolvedValue(tx(4));
  await click();
  expect(calls.map((c) => c.id)).toEqual([1, 2, 4]);
});
it("stops a pending nonce read when the previous transaction times out", async () => {
  const pending = Promise.withResolvers();
  build.mockResolvedValue([tx(1), tx(2)]);
  await show();
  await click();
  api.query.system.account = vi.fn(() => pending.promise);
  await act(async () => calls[0].notify(included));
  expect(api.query.system.account).toHaveBeenCalledOnce();
  await act(async () =>
    calls[0].notify({ status: { isFinalityTimeout: true } }),
  );
  await act(async () => pending.resolve({ nonce: 2 }));
  expect(calls).toHaveLength(1);
  expect(controller.isSubmitting).toBe(false);
  expect(options.onSubmitted).not.toHaveBeenCalled();
  expect(options.onTxError).toHaveBeenCalledOnce();
});
it("keeps the confirmation button disabled while enabling the extension", async () => {
  const pending = Promise.withResolvers();
  setup.mockReturnValue(pending.promise);
  await act(async () => root.render(<TxSubmissionButton getTxFunc={build} />));
  await click();
  expect(setup).toHaveBeenCalledOnce();
  expect(el.querySelector("button").disabled).toBe(true);
  await click();
  await act(async () => pending.resolve());
  expect(calls).toHaveLength(1);
});
it("blocks a second call even before React renders the disabled button", async () => {
  const pending = Promise.withResolvers();
  setup.mockReturnValue(pending.promise);
  await show();
  await act(async () => {
    controller.doSubmit();
    controller.doSubmit();
  });
  expect(build).toHaveBeenCalledOnce();
  await act(async () => {
    pending.resolve();
  });
  expect(calls).toHaveLength(1);
  expect(controller.isSubmitting).toBe(false);
});
it.each([
  ["proxy", { selectedProxyAddress: "P", realAddress: "P" }],
  ["multisig", { multisig: { multisigAddress: "M" }, realAddress: "M" }],
  ["wallet", { meta: { source: "talisman" } }],
])(
  "invalidates a pending wrap on a %s change even after switching back",
  async (_, change) => {
    const old = signer;
    const pending = Promise.withResolvers();
    wrap.mockReturnValueOnce(pending.promise);
    await show();
    await click();
    signer = { ...old, ...change };
    await show();
    signer = old;
    await show();
    const second = Promise.withResolvers();
    setup.mockReturnValueOnce(second.promise);
    await click();
    await act(async () => pending.resolve(tx(2)));
    expect(calls).toHaveLength(0);
    expect(controller.isSubmitting).toBe(true);
    await act(async () => second.resolve());
    expect(calls.map((c) => c.id)).toEqual([1]);
  },
);
it("releases the lock after build, wrap, extension and signing failures", async () => {
  build.mockRejectedValueOnce(Error("build"));
  await show();
  await click();
  wrap.mockRejectedValueOnce(Error("wrap"));
  await click();
  setup.mockRejectedValueOnce(Error("enable"));
  await click();
  build.mockResolvedValueOnce({
    signAndSend: vi.fn().mockRejectedValue(Error("Cancelled")),
  });
  await click();
  expect(options.onCancelled).toHaveBeenCalledOnce();
  await click();
  expect(calls).toHaveLength(1);
});
it("keeps receipt callbacks after closing a submitted transaction", async () => {
  await show();
  await click();
  await act(async () => root.render(null));
  calls[0].notify(included);
  calls[0].notify({ events: successEvents, status: { isFinalized: true } });
  expect(options.onInBlock).toHaveBeenCalledOnce();
  expect(options.onFinalized).toHaveBeenCalledOnce();
});
it("does not request a WalletConnect signature for an obsolete payload", async () => {
  signer.meta.source = "walletconnect";
  const pending = Promise.withResolvers();
  buildPayload.mockReturnValue(pending.promise);
  await show();
  await click();
  expect(buildPayload).toHaveBeenCalledOnce();
  await act(async () => root.render(null));
  await act(async () => pending.resolve({ address: "A" }));
  expect(signWcTx).not.toHaveBeenCalled();
});
it("waits for Vault submission or rejection before allowing another request", async () => {
  signer.meta.source = "polkadot-vault";
  await show();
  await click();
  await click();
  expect(sendVaultTx).toHaveBeenCalledOnce();
  await act(async () =>
    sendVaultTx.mock.calls[0][0].onError(Error("Cancelled")),
  );
  await click();
  expect(sendVaultTx).toHaveBeenCalledTimes(2);
  await act(async () => sendVaultTx.mock.calls[1][0].onSubmitted());
  expect(controller.isSubmitting).toBe(false);
});
it("advances Signet chunks on service submission without an inclusion event", async () => {
  signer.meta.source = "signet";
  sendSignet.mockResolvedValue({ ok: true });
  build.mockResolvedValue(
    ["a", "b"].map((id) => ({ method: { toHex: () => id } })),
  );
  await show();
  await click();
  expect(sendSignet.mock.calls).toEqual([["a"], ["b"]]);
  expect(options.onSubmitted).toHaveBeenCalledOnce();
});
it("does not cancel an equivalent signer on an unrelated render", async () => {
  const pending = Promise.withResolvers();
  setup.mockReturnValueOnce(pending.promise);
  await show();
  await click();
  signer = { ...signer, name: "New label" };
  await show();
  expect(controller.isSubmitting).toBe(true);
  await act(async () => pending.resolve());
  expect(calls).toHaveLength(1);
});
it("stops between chunks on a signer change, preserving the submitted receipt", async () => {
  build.mockResolvedValue([tx(1), tx(2)]);
  await show();
  await click();
  signer = { ...signer, address: "B", realAddress: "B" };
  await show();
  expect(controller.isSubmitting).toBe(false);
  await act(async () => calls[0].notify(included));
  expect(calls).toHaveLength(1);
  expect(options.onSubmitted).not.toHaveBeenCalled();
  expect(options.onInBlock).toHaveBeenCalledOnce();
});
it("guards direct cross-chain sends while setting up the signer", async () => {
  function CrossChain({ destination }) {
    const { sendTxFunc, isSubmitting } = useSendTransaction(api, destination);
    return (
      <button disabled={isSubmitting} onClick={() => sendTxFunc({ tx: tx(1) })}>
        Send
      </button>
    );
  }
  const pending = Promise.withResolvers();
  setup.mockReturnValueOnce(pending.promise);
  await act(async () => root.render(<CrossChain destination="Kusama" />));
  await click();
  await click();
  expect(setup).toHaveBeenCalledOnce();
  await act(async () => root.render(<CrossChain destination="Polkadot" />));
  await act(async () => pending.resolve());
  expect(calls).toHaveLength(0);
  await click();
  expect(calls).toHaveLength(1);
});
it("keeps tracking a wallet request already handed off without closing a new popup", async () => {
  const pending = Promise.withResolvers();
  let notify;
  build.mockResolvedValue({
    signAndSend: (_, opts, callback) => {
      notify = callback;
      return pending.promise;
    },
  });
  await show();
  await click();
  signer = { ...signer, address: "B", realAddress: "B" };
  await show();
  await act(async () => {
    pending.resolve(vi.fn());
  });
  expect(options.onSubmitted).not.toHaveBeenCalled();
  notify(included);
  notify({ events: successEvents, status: { isFinalized: true } });
  expect(options.onInBlock).toHaveBeenCalledOnce();
  expect(options.onFinalized).toHaveBeenCalledOnce();
});

const approval = event("multisig", "MultisigApproval", ["A", {}, "M", "hash"]);
const created = event("multisig", "NewMultisig", ["A", "M", "hash"]);
const executed = (result, address = "M") =>
  event("multisig", "MultisigExecuted", ["A", {}, address, "hash", result]);
const ok = executed({ isOk: true, isErr: false });
const finalizedReceipt = (...events) => ({
  status: { isFinalized: true, asFinalized: "final" },
  events: [...events, ...successEvents],
});
async function submitMultisig(sequence = false) {
  signer = {
    ...signer,
    realAddress: "M",
    multisig: { multisigAddress: "M", threshold: 3 },
  };
  if (sequence) build.mockResolvedValue([tx(1), tx(2)]);
  await show();
  await click();
}
it.each([
  ["new", created],
  ["additional", approval],
])("refreshes a %s approval without reporting execution", async (_, record) => {
  await submitMultisig();
  await act(async () => calls[0].notify(finalizedReceipt(record)));
  expect(options.onSubmitted).toHaveBeenCalledOnce();
  expect(options.onInBlock).not.toHaveBeenCalled();
  expect(options.onFinalized).not.toHaveBeenCalled();
  expect(options.onTxError).not.toHaveBeenCalled();
  expect(refreshMultisig).toHaveBeenCalledOnce();
});
it("passes the successful proxied execution receipt to both callbacks", async () => {
  signer.proxyAddress = "P";
  await submitMultisig();
  const receipt = finalizedReceipt(
    ok,
    event("proxy", "ProxyExecuted", [{ isErr: false }]),
  );
  await act(async () => calls[0].notify(receipt));
  for (const fn of [options.onInBlock, options.onFinalized]) {
    expect(fn).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ events: receipt.events, blockHash: "final" }),
    );
  }
  expect(refreshMultisig).toHaveBeenCalledOnce();
});
it.each([
  ["missing", [], "unknown"],
  ["malformed", [executed({})], "unknown"],
  ["other origin", [executed({ isOk: true }, "other")], "unknown"],
  [
    "failed",
    [executed({ isErr: true, asErr: { type: "BadOrigin" } })],
    "failed",
  ],
  [
    "failed proxy",
    [
      approval,
      event("proxy", "ProxyExecuted", [
        { isErr: true, asErr: { type: "BadOrigin" } },
      ]),
    ],
    "failed",
  ],
])(
  "stops before the next signature on a %s multisig result",
  async (_, events, outcome) => {
    await submitMultisig(true);
    const receipt = finalizedReceipt(...events);
    await act(async () =>
      calls[0].notify({ ...included, events: receipt.events }),
    );
    await act(async () => calls[0].notify(receipt));
    expect(calls).toHaveLength(1);
    expect(options.onTxError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ outcome }),
    );
    expect(options.onInBlock).not.toHaveBeenCalled();
    expect(options.onFinalized).not.toHaveBeenCalled();
    expect(options.onSubmitted).not.toHaveBeenCalled();
  },
);
it("can submit each approval in a sequence without reporting any executed calls", async () => {
  await submitMultisig(true);
  await act(async () => calls[0].notify(finalizedReceipt(created)));
  expect(calls).toHaveLength(2);
  await act(async () => calls[1].notify(finalizedReceipt(approval)));
  expect(options.onSubmitted).toHaveBeenCalledOnce();
  expect(options.onInBlock).not.toHaveBeenCalled();
  expect(options.onFinalized).not.toHaveBeenCalled();
  expect(refreshMultisig).toHaveBeenCalledTimes(2);
});
it("does not report a whole batch successful if an earlier signature only opened a proposal", async () => {
  const success = vi.fn();
  options.onInBlock = batchCallbacks(vi.fn(), success).onInBlock;
  await submitMultisig(true);
  await act(async () => calls[0].notify(finalizedReceipt(created)));
  await act(async () => calls[1].notify(finalizedReceipt(ok)));
  expect(success).not.toHaveBeenCalled();
});
it("keeps the callbacks of a direct approveAsMulti operation", async () => {
  await show();
  await click();
  await act(async () => calls[0].notify(finalizedReceipt(approval)));
  expect(options.onInBlock).toHaveBeenCalledOnce();
  expect(options.onFinalized).toHaveBeenCalledOnce();
});

it("refreshes executed work if the last call awaits more approvals", async () => {
  const success = vi.fn(),
    refresh = vi.fn();
  options.onInBlock = batchCallbacks(refresh, success).onInBlock;
  await submitMultisig(true);
  await act(async () => calls[0].notify(finalizedReceipt(ok)));
  expect(refresh).not.toHaveBeenCalled();
  await act(async () => calls[1].notify(finalizedReceipt(approval)));
  expect(options.onSubmitted).toHaveBeenCalledOnce();
  expect(refresh).toHaveBeenCalledOnce();
  expect(success).not.toHaveBeenCalled();
});
it("does not accept an unreadable finalization after an approval", async () => {
  await submitMultisig();
  await act(async () =>
    calls[0].notify({ ...included, events: [approval, ...successEvents] }),
  );
  await act(async () => calls[0].notify(finalizedReceipt()));
  expect(options.onFinalized).not.toHaveBeenCalled();
  expect(options.onTxError).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ outcome: "unknown" }),
  );
});
