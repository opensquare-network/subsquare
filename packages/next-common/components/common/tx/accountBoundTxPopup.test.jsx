// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { it, expect, vi, beforeEach, afterEach } from "vitest";
import UndelegateAllPopup from "../../summary/delegation/undelegateAllPopup";
import ClearExpiredReferendaVotePopup from "../../myvotes/clearExpiredReferendaVotePopup";
import DelegateContent from "../../gov2/delegatePopup/popupContent";
import { PopupParamsProvider } from "../../popupWithSigner/context/params";
import {
  SignerContextProvider,
  useSignerContext,
  SignerContext,
} from "../../popupWithSigner/context/signer";

let api,
  user,
  multi,
  root,
  el,
  signer,
  estimate,
  submit,
  paymentInfo,
  reportError;
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => false,
}));
const num = (n) => ({ toNumber: () => n });
const method = (...params) => ({ toHex: () => JSON.stringify(params) });
const emptyTrack = {
  isCasting: true,
  asCasting: {
    votes: [],
    prior: [num(0), 0],
    delegations: { votes: 0, capital: 0 },
  },
};
vi.mock("next-common/context/user", () => ({ useUser: () => user }));
vi.mock("next-common/context/connectedAccount", () => ({
  useConnectedAccount: () => ({ wallet: "polkadot-js" }),
}));
vi.mock("next-common/hooks/connect/useInjectedWeb3", () => ({
  default: () => ({}),
}));
vi.mock("next-common/hooks/connect/useInjectedWeb3Extension", () => ({
  findInjectedExtension: () => null,
}));
vi.mock("next-common/utils/watchOnly", () => ({
  isWatchOnlyAccount: () => false,
}));
vi.mock("next-common/utils", async () => ({
  ...(await import("next-common/utils/isSameAddress")),
  checkInputValue: (value) => ({
    gt: (limit) => Number(value) > Number(limit),
    toString: () => value,
  }),
}));
vi.mock("next-common/utils/address", () => ({
  normalizeAddress: (address) => address,
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ decimals: 0 }),
}));
vi.mock("next-common/utils/hooks/useAddressVotingBalance", () => ({
  useAddressVotingBalance: () => ({ balance: "20" }),
}));
vi.mock("next-common/components/popup/fields/votingBalanceSigner", () => ({
  default: () => null,
}));
vi.mock("next-common/components/popup/fields/convictionField", () => ({
  default: () => null,
}));
vi.mock("next-common/components/popup/fields/multiTrackField", () => ({
  default: () => null,
}));
vi.mock("next-common/components/democracy/delegatePopup/target", () => ({
  default: () => null,
}));
vi.mock("next-common/components/democracy/delegatePopup/voteValue", () => ({
  default: ({ setInputVoteBalance }) => (
    <button id="amount" onClick={() => setInputVoteBalance("10")}>
      Set balance
    </button>
  ),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/utils/delegationInBlock", () => ({
  onOpenGovDelegationInBlock: (cb) => cb,
}));
vi.mock("next-common/components/popupWithSigner/context/feeAsset", () => ({}));
vi.mock("next-common/components/popupWithSigner", () => ({
  default: ({ children }) => (
    <SignerContextProvider extensionAccounts={[]}>
      {children}
    </SignerContextProvider>
  ),
}));
vi.mock("next-common/components/signerPopup/signerWithBalance", () => ({
  default: function Signer({ noSwitchSigner }) {
    signer = useSignerContext();
    return <span>{noSwitchSigner ? "locked" : "switchable"}</span>;
  },
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: ({ getTxFunc, disabled, onTxError }) => {
    submit = getTxFunc;
    reportError = onTxError;
    return <button disabled={disabled}>Confirm</button>;
  },
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: ({ children }) => children }),
);
vi.mock("next-common/components/estimatedGas", () => ({
  default: ({ getTxFunc }) => {
    estimate = getTxFunc;
    return null;
  },
}));
vi.mock("next-common/components/popup/label", () => ({ default: () => null }));
vi.mock("next-common/components/myvotes/popupCommon/relatedReferenda", () => ({
  default: ({ relatedReferenda }) => (
    <span>{relatedReferenda.map((id) => "#" + id).join(", ")}</span>
  ),
}));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  el = document.createElement("div");
  root = createRoot(el);
  user = { address: "A" };
  multi = vi.fn(async () => [
    { isCasting: true, asCasting: { votes: [] } },
    { isDelegating: true },
  ]);
  paymentInfo = vi.fn(async () => ({ weight: { refTime: 1 } }));
  api = {
    rpc: {
      chain: { getHeader: async () => ({ hash: "best", number: num(100) }) },
    },
    at: async () => api,
    consts: {
      convictionVoting: { voteLockingPeriod: num(10) },
      system: {
        blockWeights: {
          perClass: {
            normal: { maxExtrinsic: { toJSON: () => ({ refTime: 100 }) } },
          },
        },
      },
    },
    query: {
      convictionVoting: {
        votingFor: { multi },
        classLocksFor: vi.fn(async () => [
          [num(1), 10],
          [num(2), 10],
        ]),
      },
    },
    tx: {
      convictionVoting: {
        undelegate: (trackId) => ({
          trackId,
          paymentInfo,
          method: method("undelegate", trackId),
        }),
        removeVote: (trackId, index) => ({
          trackId,
          paymentInfo,
          method: method("removeVote", trackId, index),
        }),
        unlock: (trackId, address) => ({
          trackId,
          address,
          paymentInfo,
          method: method("unlock", trackId, address),
        }),
      },
      utility: {
        batch: (calls) => ({
          calls,
          method: method(
            "batch",
            calls.map((c) => c.method.toHex()),
          ),
        }),
      },
    },
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
const show = (element) => act(async () => root.render(element));

it("previews and submits only eligible delegation tracks, skipping new votes and existing delegations", async () => {
  api.tx.convictionVoting.delegate = vi.fn((trackId, ...args) => ({
    trackId,
    method: method("delegate", trackId, ...args),
  }));
  multi.mockResolvedValue([
    emptyTrack,
    { isDelegating: true },
    { isCasting: true, asCasting: { votes: [[num(10), {}]] } },
  ]);
  await show(
    <SignerContextProvider extensionAccounts={[]}>
      <PopupParamsProvider tracks={[1, 2, 3]}>
        <DelegateContent defaultTargetAddress="B" />
      </PopupParamsProvider>
    </SignerContextProvider>,
  );
  expect(multi).not.toHaveBeenCalled();
  await act(async () => el.querySelector("#amount").click());
  expect(el.textContent).toContain("Tracks #1");
  await expect(estimate()).resolves.toMatchObject({ trackId: 1 });
  await expect(submit()).resolves.toMatchObject({ trackId: 1 });
  expect(api.tx.convictionVoting.delegate).toHaveBeenCalledTimes(2);
  expect(api.tx.convictionVoting.delegate).toHaveBeenCalledWith(
    1,
    "B",
    0,
    "10",
  );
});

it("updates the fee and summary when a removal finishes but its unlock is pending", async () => {
  const split = { isSplit: true, asSplit: { aye: 1, nay: 1 } };
  multi
    .mockResolvedValueOnce([
      {
        isCasting: true,
        asCasting: { ...emptyTrack.asCasting, votes: [[num(10), split]] },
      },
    ])
    .mockResolvedValue([emptyTrack]);
  api.query.referenda = {
    referendumInfoFor: {
      multi: async () => [{ toJSON: () => ({ rejected: [1] }) }],
    },
  };
  await show(
    <ClearExpiredReferendaVotePopup
      ownerAddress="A"
      votes={[{ trackId: 1, referendumIndex: 10 }]}
      unlockTracks={[1]}
    />,
  );
  expect(el.textContent).toContain("#10");
  const preview = await estimate();
  expect(preview.calls.map((c) => c.method.toHex())).toEqual([
    method("removeVote", 1, 10).toHex(),
    method("unlock", 1, "A").toHex(),
  ]);
  await act(async () => {
    expect(await submit()).toBeUndefined();
  });
  expect(el.textContent).not.toContain("#10");
  await expect(estimate()).resolves.toMatchObject({ address: "A", trackId: 1 });
  await expect(submit()).resolves.toMatchObject({ address: "A", trackId: 1 });
});

it("rebuilds the remaining actions after interruption without submitting again", async () => {
  const refresh = vi.fn();
  multi.mockResolvedValueOnce([{ isDelegating: true }, { isDelegating: true }]);
  await show(
    <UndelegateAllPopup
      ownerAddress="A"
      trackIds={[1, 2]}
      onInBlock={refresh}
    />,
  );
  expect(el.textContent).toContain("#1, #2");
  await act(async () =>
    reportError({ outcome: "interrupted", failedIndex: 1 }),
  );
  expect(refresh).toHaveBeenCalledOnce();
  expect(el.textContent).not.toContain("#1");
  expect(el.textContent).toContain("#2");
  await expect(estimate()).resolves.toMatchObject({ trackId: 2 });
  expect(multi).toHaveBeenCalledTimes(2);
});

it("discards a delayed preview after replacing the API and lets a failed read retry", async () => {
  const pending = Promise.withResolvers();
  multi.mockReturnValueOnce(pending.promise);
  const popup = <UndelegateAllPopup ownerAddress="A" trackIds={[1, 2]} />;
  await show(popup);
  expect(el.querySelector("button").disabled).toBe(true);
  const next = vi
    .fn()
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValue([emptyTrack, { isDelegating: true }]);
  api = { ...api, query: { convictionVoting: { votingFor: { multi: next } } } };
  await show(React.cloneElement(popup));
  expect(el.textContent).toMatch(/try again/i);
  await act(async () => el.querySelector("button").click());
  await act(async () => pending.resolve([{ isDelegating: true }, emptyTrack]));
  await expect(estimate()).resolves.toMatchObject({ trackId: 2 });
  expect(el.textContent).not.toContain("#1");
});

it("requires confirmation for a different split and reuses the preview for fees", async () => {
  multi.mockResolvedValue([{ isDelegating: true }, { isDelegating: true }]);
  await show(<UndelegateAllPopup ownerAddress="A" trackIds={[1, 2]} />);
  await expect(estimate()).resolves.toMatchObject({
    calls: [{ trackId: 1 }, { trackId: 2 }],
  });
  expect(multi).toHaveBeenCalledOnce();
  paymentInfo.mockResolvedValue({ weight: { refTime: 80 } });
  await act(async () => {
    expect(await submit()).toBeUndefined();
  });
  expect(el.textContent).toContain("2 transactions");
  await expect(estimate()).resolves.toMatchObject([
    { trackId: 1 },
    { trackId: 2 },
  ]);
  await expect(submit()).resolves.toMatchObject([
    { trackId: 1 },
    { trackId: 2 },
  ]);
});

it("shows one transaction after four of five undelegations have completed", async () => {
  delete api.consts.system;
  multi.mockResolvedValue([
    emptyTrack,
    emptyTrack,
    emptyTrack,
    emptyTrack,
    { isDelegating: true },
  ]);
  await show(
    <UndelegateAllPopup ownerAddress="A" trackIds={[1, 2, 3, 4, 5]} />,
  );
  expect(el.textContent).not.toContain("2 transactions");
  expect(el.textContent).toContain("#5");
  expect(el.textContent).not.toContain("#1");
  await expect(estimate()).resolves.toMatchObject({ trackId: 5 });
  await expect(submit()).resolves.toMatchObject({ trackId: 5 });
});

it("requires another confirmation if the remaining track changes without a count change", async () => {
  await show(<UndelegateAllPopup ownerAddress="A" trackIds={[1, 2]} />);
  await expect(estimate()).resolves.toMatchObject({ trackId: 2 });
  multi.mockResolvedValue([{ isDelegating: true }, emptyTrack]);
  await act(async () => {
    expect(await submit()).toBeUndefined();
  });
  expect(el.textContent).toContain("#1");
  expect(el.textContent).toMatch(/review/i);
  await expect(estimate()).resolves.toMatchObject({ trackId: 1 });
  await expect(submit()).resolves.toMatchObject({ trackId: 1 });
});

it("sizes, estimates and submits using the popup proxy even under a different outer signer", async () => {
  user.proxyAddress = "B";
  multi.mockResolvedValue([{ isDelegating: true }, { isDelegating: true }]);
  await show(
    <SignerContext.Provider value={{ signerAccount: { realAddress: "A" } }}>
      <UndelegateAllPopup ownerAddress="B" trackIds={[1, 2]} />
    </SignerContext.Provider>,
  );
  expect(signer.signerAccount.realAddress).toBe("B");
  expect(paymentInfo).toHaveBeenCalledWith("B");
  expect(el.textContent).toContain("locked");
  await expect(estimate()).resolves.toMatchObject({
    calls: [{ trackId: 1 }, { trackId: 2 }],
  });
  await expect(submit()).resolves.toMatchObject({
    calls: [{ trackId: 1 }, { trackId: 2 }],
  });
  const keys = [
    ["B", 1],
    ["B", 2],
  ];
  expect(multi).toHaveBeenNthCalledWith(1, keys);
  expect(multi).toHaveBeenNthCalledWith(2, keys);
});

it.each(["undelegate", "clear"])(
  "blocks %s for a different origin until its own list is opened",
  async (action) => {
    const popup = (ownerAddress) =>
      action === "undelegate" ? (
        <UndelegateAllPopup ownerAddress={ownerAddress} trackIds={[1, 2]} />
      ) : (
        <ClearExpiredReferendaVotePopup
          ownerAddress={ownerAddress}
          unlockTracks={[2]}
        />
      );
    if (action === "clear") multi.mockResolvedValue([emptyTrack]);
    await show(popup("A"));
    expect(el.querySelector("button")).toBeTruthy();
    multi.mockClear();
    await act(async () => signer.setSelectedProxyAddress("B"));
    expect(el.querySelector("button")).toBeNull();
    expect(el.querySelector("[role=alert]")).toBeTruthy();
    expect(multi).not.toHaveBeenCalled();
    await show(popup("B"));
    await expect(submit()).resolves.toMatchObject({ trackId: 2 });
    if (action === "clear") expect(multi).toHaveBeenCalledWith([["B", 2]]);
    else
      expect(multi).toHaveBeenCalledWith([
        ["B", 1],
        ["B", 2],
      ]);
  },
);

it("does not create a transaction for a missing list owner or a different multisig", async () => {
  await show(<UndelegateAllPopup trackIds={[1, 2]} />);
  expect(el.querySelector("button")).toBeNull();
  await show(<UndelegateAllPopup ownerAddress="A" trackIds={[1, 2]} />);
  multi.mockClear();
  await act(async () => signer.setMultisig({ multisigAddress: "M" }));
  expect(el.querySelector("button")).toBeNull();
  expect(multi).not.toHaveBeenCalled();
});

it("rechecks on confirm and distinguishes RPC failure from a completed undelegation", async () => {
  await show(<UndelegateAllPopup ownerAddress="A" trackIds={[1, 2]} />);
  await expect(estimate()).resolves.toMatchObject({ trackId: 2 });
  multi
    .mockRejectedValueOnce(Error("RPC offline"))
    .mockResolvedValueOnce([{ isCasting: true }, { isCasting: true }]);
  await expect(submit()).rejects.toThrow(/try again/i);
  await act(async () => {
    expect(await submit()).toBeUndefined();
  });
  expect(el.textContent).toMatch(/no.*delegat/i);
  await act(async () => el.querySelector("button").click());
  await expect(submit()).resolves.toMatchObject({ trackId: 2 });
});

it("does not fall through to unlock when vote verification fails", async () => {
  multi.mockResolvedValue([emptyTrack]);
  await show(
    <ClearExpiredReferendaVotePopup
      ownerAddress="A"
      votes={[{ trackId: 1, referendumIndex: 10 }]}
      unlockTracks={[1]}
    />,
  );
  multi
    .mockRejectedValueOnce(Error("RPC offline"))
    .mockResolvedValueOnce([emptyTrack]);
  await expect(submit()).rejects.toThrow(/try again/i);
  await expect(submit()).resolves.toMatchObject({ trackId: 1, address: "A" });
});

it("does not sign a stale unlock after the vote and class lock are gone", async () => {
  multi.mockResolvedValue([emptyTrack]);
  await show(
    <ClearExpiredReferendaVotePopup
      ownerAddress="A"
      votes={[{ trackId: 1, referendumIndex: 10 }]}
      unlockTracks={[1]}
    />,
  );
  multi.mockResolvedValue([emptyTrack]);
  await expect(estimate()).resolves.toMatchObject({ trackId: 1, address: "A" });
  api.query.convictionVoting.classLocksFor.mockResolvedValue([]);
  await act(async () => {
    expect(await submit()).toBeUndefined();
  });
  expect(el.textContent).toMatch(/no expired/i);
});

it("blocks an unlock when the class lock read fails", async () => {
  multi.mockResolvedValue([emptyTrack]);
  await show(
    <ClearExpiredReferendaVotePopup ownerAddress="A" unlockTracks={[1]} />,
  );
  multi.mockResolvedValue([emptyTrack]);
  api.query.convictionVoting.classLocksFor.mockRejectedValue(Error("offline"));
  await expect(submit()).rejects.toThrow(/try again/i);
});
