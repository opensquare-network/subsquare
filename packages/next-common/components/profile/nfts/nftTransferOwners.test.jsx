// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createSendTxEventHandler } from "next-common/utils/sendTransaction/sendSubstrateTx";
import NftTransferPopup from "./nftTransferPopup";
import useNftCollectionItems from "./useNftCollectionItems";

let chain, api, tx, root;
const toast = vi.fn();
const refreshAccount = vi.fn();
vi.mock("next-common/hooks/useAssetHubChain", () => ({
  useAssetHubChain: () => chain,
}));
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapi: () => api,
  useAssetHubApi: () => ({}),
}));
vi.mock("react-redux", () => ({ useDispatch: () => toast }));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newSuccessToast: (message) => message,
}));
vi.mock("next-common/utils", () => ({ isSameAddress: () => false }));
vi.mock("./useAccountNftCollections", () => ({
  invalidateNftCollections: (...args) => refreshAccount(...args),
}));
vi.mock("next-common/components/popupWithSigner", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  usePopupParams: () => ({ collectionId: 0, itemId: 2 }),
  useSignerAccount: () => ({ realAddress: "alice" }),
}));
vi.mock("next-common/components/popup/fields/signerField", () => ({
  default: () => null,
}));
vi.mock("next-common/components/addressComboWithContacts/field", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/estimatedGas", () => ({ default: () => null }));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: (props) => {
    tx = props;
    return null;
  },
}));

const entries = (owner) =>
  [10, 2].map((id) => ({ keyArgs: [0, id], value: { owner } }));
function connection(getEntries) {
  return { query: { Nfts: { Item: { getEntries } } } };
}
const items = {};
function Detail({ id, enabled = true }) {
  items[id] = useNftCollectionItems(id, enabled);
  return null;
}
async function render(ui) {
  await act(async () => root.render(ui));
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  chain = "polkadot-assethub";
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it("shares one sorted best-block read across consumers and reopens, but never across APIs", async () => {
  const read = vi.fn().mockResolvedValue(entries("alice"));
  api = connection(read);
  await render(<Detail id={0} enabled={false} />);
  expect(read).not.toHaveBeenCalled();
  await render(
    <>
      <Detail id={0} />
      <Detail id={0} />
    </>,
  );
  expect(items[0]).toEqual({
    itemIds: [2, 10],
    itemOwners: { 2: "alice", 10: "alice" },
  });
  await render(null);
  await render(<Detail id={0} />);
  expect(read).toHaveBeenCalledOnce();
  expect(read).toHaveBeenCalledWith(0, { at: "best" });
  api = connection(vi.fn().mockResolvedValue(entries("bob")));
  await render(<Detail id={0} />);
  expect(items[0].itemOwners[2]).toBe("bob");
});

it("keeps owners after a failed transfer and retries a failed item read on reopen", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const read = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(entries("alice"));
  api = connection(read);
  await render(<Detail id={0} />);
  expect(items[0]).toEqual({ itemIds: [], itemOwners: {} });
  await render(null);
  await render(
    <>
      <NftTransferPopup />
      <Detail id={0} />
    </>,
  );
  const onError = vi.fn();
  const notify = createSendTxEventHandler({ ...tx, onError });
  await act(async () =>
    notify({
      status: { isInBlock: true },
      events: [
        {
          event: {
            section: "system",
            method: "ExtrinsicFailed",
            data: [{ type: "Failed" }],
          },
        },
      ],
    }),
  );
  expect(onError).toHaveBeenCalledOnce();
  expect(refreshAccount).not.toHaveBeenCalled();
  expect(toast).not.toHaveBeenCalled();
  expect(read).toHaveBeenCalledTimes(2);
  expect(items[0].itemOwners[2]).toBe("alice");
});
