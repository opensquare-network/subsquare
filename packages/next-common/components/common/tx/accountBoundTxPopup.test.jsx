// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { it, expect, vi, beforeEach, afterEach } from "vitest";
import UndelegateAllPopup from "../../summary/delegation/undelegateAllPopup";
import ClearExpiredReferendaVotePopup from "../../myvotes/clearExpiredReferendaVotePopup";
import {
  SignerContextProvider,
  useSignerContext,
  SignerContext,
} from "../../popupWithSigner/context/signer";

let api, user, multi, root, el, signer, estimate, submit, paymentInfo;
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => false,
}));
const num = (n) => ({ toNumber: () => n });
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
vi.mock("next-common/utils", () => import("next-common/utils/isSameAddress"));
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
  default: ({ getTxFunc }) => {
    submit = getTxFunc;
    return <button>Confirm</button>;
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
  default: () => null,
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
        undelegate: (trackId) => ({ trackId, paymentInfo }),
        removeVote: (trackId) => ({ trackId, paymentInfo }),
        unlock: (trackId, address) => ({ trackId, address, paymentInfo }),
      },
      utility: { batch: (calls) => ({ calls }) },
    },
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
const show = (element) => act(async () => root.render(element));

it("sizes, estimates and submits using the popup proxy even under a different outer signer", async () => {
  user.proxyAddress = "B";
  await show(
    <SignerContext.Provider value={{ signerAccount: { realAddress: "A" } }}>
      <UndelegateAllPopup ownerAddress="B" trackIds={[1, 2]} />
    </SignerContext.Provider>,
  );
  expect(signer.signerAccount.realAddress).toBe("B");
  expect(paymentInfo).toHaveBeenCalledWith("B");
  expect(el.textContent).toContain("locked");
  await expect(estimate()).resolves.toMatchObject({ trackId: 2 });
  await expect(submit()).resolves.toMatchObject({ trackId: 2 });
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
    await show(popup("A"));
    expect(el.querySelector("button")).toBeTruthy();
    await act(async () => signer.setSelectedProxyAddress("B"));
    expect(el.querySelector("button")).toBeNull();
    expect(el.querySelector("[role=alert]")).toBeTruthy();
    expect(multi).not.toHaveBeenCalled();
    if (action === "clear") multi.mockResolvedValue([emptyTrack]);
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
  await expect(submit()).rejects.toThrow(/no.*delegat/i);
  await expect(submit()).resolves.toMatchObject({ trackId: 2 });
});

it("does not fall through to unlock when vote verification fails", async () => {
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
  await expect(submit()).rejects.toThrow(/no expired/i);
});

it("blocks an unlock when the class lock read fails", async () => {
  await show(
    <ClearExpiredReferendaVotePopup ownerAddress="A" unlockTracks={[1]} />,
  );
  multi.mockResolvedValue([emptyTrack]);
  api.query.convictionVoting.classLocksFor.mockRejectedValue(Error("offline"));
  await expect(submit()).rejects.toThrow(/try again/i);
});
