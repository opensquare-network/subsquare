// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import Transfer from "next-common/components/dotusd/transferPopup";
import { useAccountTransferPopup } from "next-common/components/overview/accountInfo/hook/useAccountTransferPopup";
import Asset from "next-common/components/assethubMigrationAssets/transferPopup";
import NFT from "next-common/components/profile/nfts/nftTransferPopup";

let api, signer, setup, root, el, calls, itemId;
const noop = () => {};
const wrap = vi.fn(),
  buildPayload = vi.fn(),
  signWcTx = vi.fn(),
  sendVaultTx = vi.fn(),
  sendSignet = vi.fn();
vi.mock("next-common/components/popupWithSigner/context", () => ({
  useSignerAccount: () => signer,
  useExtensionAccounts: () => [],
  usePopupParams: () => ({
    collectionId: 4,
    itemId,
    assetId: 1,
    decimals: 0,
    symbol: "dotUSD",
    asset: {
      assetId: 2,
      location: 3,
      storageLocation: storageKey,
      decimals: 0,
      transferrable: "100",
      transferable: "100",
    },
  }),
  useFeeAssetConfig: () => ({}),
  useSetSigner: () => setup,
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/popup", () => ({ usePopupOnClose: () => noop }));
vi.mock("next-common/components/watchOnly/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/utils", () => ({
  cn: () => "",
  isSameAddress: (a, b) => a === b,
}));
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
  default: () => noop,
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
    ].map((k) => [k, (...args) => messages.push(...args)]),
  ),
);
vi.mock("next-common/utils/sendTransaction", async () => ({
  ...(await vi.importActual(
    "next-common/utils/sendTransaction/sendSubstrateTx",
  )),
  wrapTransaction: (...args) => wrap(...args),
}));
const click = () => act(async () => el.querySelector("button").click());
const tx = (id) => ({
  signAndSend: async (address, opts, notify) => {
    calls.push({ address, id, notify });
    return vi.fn();
  },
});
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  el = document.createElement("div");
  root = createRoot(el);
  api = { query: { system: { account: async () => ({ nonce: 1 }) } } };
  signer = { address: "A", realAddress: "A", meta: { source: "polkadot-js" } };
  wrap.mockImplementation(async (api, tx) => tx);
  setup = vi.fn(async () => {});
  calls = [];
  itemId = 7;
  readBalance = vi.fn(async ([[, address]], publish) => {
    publish([account(address === "B" ? "1" : "100")]);
    return noop;
  });
  api.query.assets = api.query.foreignAssets = {
    account: { multi: readBalance },
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
let messages, changeRecipient, changeAmount, transferableAtOrigin;
vi.mock("next-common/components/popupWithSigner", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/signerPopup/signerWithBalance", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/estimatedGas", () => ({ default: () => null }));
vi.mock("next-common/components/popup/label", () => ({ default: () => null }));
vi.mock(
  "next-common/components/assethubMigrationAssets/swap/components/tokenIcon",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/dotusd/useDotUsdBalance", () => ({
  default: () => ({ transferrable: transferableAtOrigin }),
}));
vi.mock("next-common/components/popup/fields/transferAmountField", () => ({
  default: ({ transferAmount, setTransferAmount, transferrable }) => {
    changeAmount = setTransferAmount;
    return (
      <span>
        {transferAmount}
        <small>{transferrable}</small>
      </span>
    );
  },
}));
vi.mock("next-common/components/popup/fields/addressComboField", () => ({
  default: ({ defaultAddress, setAddress }) => {
    changeRecipient = setAddress;
    return <span>{defaultAddress}</span>;
  },
}));

function Foreign() {
  return <Asset foreign />;
}
function Native() {
  const { component, showPopup } = useAccountTransferPopup();
  React.useEffect(() => {
    if (!component) showPopup();
  }, [component, showPopup]);
  return component;
}
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ symbol: "DOT", decimals: 0 }),
}));
vi.mock("next-common/components/popup/fields/existentialDepositField", () => ({
  default: () => null,
}));
vi.mock("next-common/components/popup/fields/signerField", () => ({
  default: () => null,
}));
vi.mock("next-common/components/setting/styled", () => ({
  WarningMessage: () => null,
}));
vi.mock("next-common/utils/hooks/chain/useQueryExistentialDeposit", () => ({
  default: () => null,
}));
vi.mock("next-common/utils/hooks/useAddressBalance", () => ({
  querySystemAccountBalance: async () => null,
}));
vi.mock("next-common/hooks/balance/useSubBalanceInfo", () => ({
  useSubBalanceInfo: () => ({ value: { transferrable: transferableAtOrigin } }),
}));
vi.mock("next-common/components/addressComboWithContacts/field", () => ({
  default: ({ address, setAddress }) => {
    changeRecipient = setAddress;
    return <span>{address}</span>;
  },
}));
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubApi: () => api,
}));
vi.mock("next-common/hooks/useAssetHubChain", () => ({
  useAssetHubChain: () => "local",
}));
vi.mock("next-common/services/nft/collectionItems", () => ({
  invalidateCollectionItems: () => {},
}));
vi.mock("next-common/components/profile/nfts/useAccountNftCollections", () => ({
  invalidateNftCollections: () => {},
}));
const forms = [
  ["native", Native, 0],
  ["dotUSD", Transfer, 1],
  ["asset", Asset, 2],
  ["foreign", Foreign, 3],
  ["NFT", NFT, 4],
];
async function form(Form) {
  vi.stubGlobal("React", React);
  messages = [];
  transferableAtOrigin = "100";
  api.tx = {
    nfts: { transfer: (collection, item, to) => tx([collection, to, item]) },
    balances: { transferKeepAlive: (to, amount) => tx([0, to, amount]) },
    foreignAssets: { transfer: (asset, to, amount) => tx([asset, to, amount]) },
    assets: { transfer: (asset, to, amount) => tx([asset, to, amount]) },
  };
  await act(async () => root.render(<Form />));
  await act(async () => {
    changeRecipient("Bob");
    if (Form !== NFT) changeAmount("10");
  });
}
for (const [label, Form, id] of forms) {
  it.each(Form === NFT ? ["recipient"] : ["recipient", "amount"])(
    label + " requires another confirmation after editing the %s",
    async (field) => {
      const pending = Promise.withResolvers();
      api.query.system.account = vi.fn(() => pending.promise);
      await form(Form);
      await click();
      expect(api.query.system.account).toHaveBeenCalledOnce();
      await act(async () => {
        if (field === "recipient") changeRecipient("Alice");
        else changeAmount("20");
      });
      await act(async () => pending.resolve({ nonce: 1 }));
      expect(calls).toHaveLength(0);
      await click();
      expect(calls.map((c) => c.id)).toEqual([
        [
          id,
          field === "recipient" ? "Alice" : "Bob",
          Form === NFT ? 7 : field === "amount" ? "20" : "10",
        ],
      ]);
    },
  );
  if (Form === Asset || Form === Foreign)
    it(
      label + " uses the new origin balance, ignoring the original list",
      async () => {
        await form(Form);

        signer = { ...signer, realAddress: "B", selectedProxyAddress: "B" };
        await act(async () => root.render(<Form />));
        expect(el.querySelector("small").textContent).toBe("1");
        expect(readBalance).toHaveBeenLastCalledWith(
          [[Form === Asset ? 2 : storageKey, "B"]],
          expect.any(Function),
        );
        await click();
        expect(calls).toHaveLength(0);
      },
    );
}
const storageKey = { toJSON: () => 3 };
let readBalance;
function account(balance, status = { isLiquid: true }) {
  return { isSome: true, unwrap: () => ({ balance, status }) };
}
it("waits for an asset account, allows retry and rejects missing or blocked balances", async () => {
  let publish;
  readBalance
    .mockImplementationOnce(async () => {
      throw Error("offline");
    })
    .mockImplementationOnce(async (_, cb) => {
      publish = cb;
      return noop;
    });
  await form(Asset);
  expect(el.querySelector("[role=alert]")).toBeTruthy();
  await act(async () => el.querySelector("[role=alert] button").click());
  const confirm = () =>
    [...el.querySelectorAll("button")].find((b) => b.textContent === "Confirm");
  expect(confirm().disabled).toBe(true);
  for (const value of [
    { isNone: true },
    account("100", { isBlocked: true }),
    account("100", { isFrozen: true }),
  ]) {
    await act(async () => publish([value]));
    await act(async () => confirm().click());
    expect(calls).toHaveLength(0);
  }
  await act(async () => publish([account("100")]));
  await act(async () => confirm().click());
  expect(calls).toHaveLength(1);
});
it("cancels a changed NFT item even with the same recipient", async () => {
  const pending = Promise.withResolvers();
  setup.mockReturnValueOnce(pending.promise);
  await form(NFT);
  await click();
  itemId = 8;
  await act(async () => root.render(<NFT />));
  await act(async () => pending.resolve());
  expect(calls).toHaveLength(0);
});
it("keeps an equivalent amount during wallet setup and follows the receipt after edits", async () => {
  const pending = Promise.withResolvers();
  setup.mockReturnValueOnce(pending.promise);
  await form(Native);
  await click();
  await act(async () => changeAmount("10.00"));
  await act(async () => pending.resolve());
  expect(calls).toHaveLength(1);
  await act(async () => changeRecipient("Alice"));
  await act(async () =>
    calls[0].notify({
      status: { isInBlock: true },
      events: [{ event: { section: "system", method: "ExtrinsicSuccess" } }],
    }),
  );
  expect(messages).toContain("Transfer successfully");
});
it("discards a pending transfer if an updated asset balance is insufficient", async () => {
  const pending = Promise.withResolvers();
  setup.mockReturnValueOnce(pending.promise);
  await form(Asset);
  await click();
  const publish = readBalance.mock.calls[0][1];
  await act(async () => publish([account("2")]));
  await act(async () => pending.resolve());
  expect(calls).toHaveLength(0);
});
it("ignores a late account update after switching origins", async () => {
  await form(Foreign);
  const publish = readBalance.mock.calls[0][1];
  signer = { ...signer, realAddress: "B", selectedProxyAddress: "B" };
  await act(async () => root.render(<Foreign />));
  await act(async () => publish([account("200")]));
  expect(el.querySelector("small").textContent).toBe("1");
  await click();
  expect(calls).toHaveLength(0);
});
