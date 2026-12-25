// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import nextApi, { backendApi } from "next-common/services/nextApi";
import toast from "next-common/store/reducers/toastSlice";
import PublishAnnouncementPopup from "../PublishAnnouncementPopup";
import { RevokeButton } from "./detailButtons";
import useAddressDelegation from "./useAddressDelegation";
import { DelegatesRefreshProvider } from "./refreshContext";
import { useDelegatesData } from "./useDelegatesData";

let tab, store, root, container;
const signMessage = vi.fn(async () => "signature");
const onClose = vi.fn();
const query = { page: 2, sort: "participation" };
const manifesto = {
  source: "sima",
  shortDescription: "Bio",
  longDescription: "Full bio",
};

vi.mock("next-common/components/profile/votingHistory/common", () => ({
  Referenda: "Referenda",
  Democracy: "Democracy",
  useModuleTab: () => tab,
}));
vi.mock("next-common/services/nextApi", () => ({
  default: { post: vi.fn(async () => ({})) },
  backendApi: { fetch: vi.fn(async () => ({ result: { total: 37 } })) },
}));
vi.mock("next-common/hooks/useSignMessage", () => ({
  useSignMessage: () => signMessage,
}));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  useSignerAccount: () => ({ address: "signer", meta: { source: "wallet" } }),
}));
vi.mock("next-common/sima/actions/common", () => ({
  getRealField: (address) => ({ address, section: "proxy" }),
}));
vi.mock("next-common/utils", () => ({ isSameAddress: (a, b) => a === b }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("next-common/context/proxy", () => ({ useMyProxied: vi.fn() }));
vi.mock("@osn/icons/subsquare", () => ({ SystemSubtract: () => null }));
vi.mock("next-common/components/popupWithSigner", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/popupWithSigner/signerPopupWrapper", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/popup/wrapper", () => ({
  PopupButtonWrapper: "div",
}));
vi.mock("next-common/components/popup/fields/editorField", () => ({
  default: () => null,
}));
vi.mock("next-common/components/popup/fields/textInputField", () => ({
  default: () => null,
}));
vi.mock("next-common/lib/button/primary", () => ({ default: Button }));
vi.mock("next-common/lib/button/secondary", () => ({ default: Button }));

function Button({ onClick, children }) {
  return <button onClick={onClick}>{children}</button>;
}

function List({ page = query.page }) {
  const { data } = useDelegatesData({ tab, ...query, page });
  return <output>{data?.total}</output>;
}

function AnnouncementAddress() {
  useAddressDelegation("delegate");
  return null;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  tab = "Referenda";
  store = configureStore({
    reducer: { toast },
  });
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

async function submit(action, { sibling, announcement } = {}) {
  await act(async () =>
    root.render(
      <Provider store={store}>
        <DelegatesRefreshProvider>
          <List />
          {announcement}
          {action === "publish" ? (
            <PublishAnnouncementPopup
              myDelegation={{ manifesto }}
              proxyAddress="delegate"
              onClose={onClose}
            />
          ) : (
            <RevokeButton address="delegate" />
          )}
        </DelegatesRefreshProvider>
        {sibling}
      </Provider>,
    ),
  );
  await act(async () => container.querySelector("button").click());
}

it("refreshes only the page that published the announcement", async () => {
  await submit("publish", {
    sibling: (
      <DelegatesRefreshProvider>
        <List page={3} />
      </DelegatesRefreshProvider>
    ),
  });
  expect(backendApi.fetch.mock.calls.map(([, params]) => params.page)).toEqual([
    2, 3, 2,
  ]);
});

it.each(["publish", "revoke"])(
  "refreshes the announcement address alongside the list after %s",
  async (action) => {
    await submit(action, { announcement: <AnnouncementAddress /> });
    const list = "delegation/referenda/delegates";
    const address = `${list}/delegate`;
    expect(backendApi.fetch.mock.calls.map(([path]) => path)).toEqual([
      list,
      address,
      list,
      address,
    ]);
  },
);

it("ignores an older list response after a revoke refresh", async () => {
  const first = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(first.promise);
  await submit("revoke");
  expect(container.querySelector("output").textContent).toBe("37");
  await act(async () => first.resolve({ result: { total: 42 } }));
  expect(container.querySelector("output").textContent).toBe("37");
});

it.each(["publish", "revoke"])(
  "refreshes the current list after %s succeeds",
  async (action) => {
    await submit(action);
    const publish = action === "publish";
    const endpoint = "delegation/announcements" + (publish ? "" : "/unset");
    const [message, address, signerWallet] = signMessage.mock.calls[0];
    const entity = JSON.parse(message);
    expect(entity).toEqual({
      action: (publish ? "set" : "unset") + "-delegation-announcement",
      ...(publish && { shortDescription: "Bio", longDescription: "Full bio" }),
      timestamp: expect.any(Number),
      real: { address: "delegate", section: "proxy" },
    });
    expect([address, signerWallet]).toEqual(["signer", "wallet"]);
    expect(nextApi.post).toHaveBeenCalledWith(endpoint, {
      entity,
      address,
      signerWallet,
      signature: "signature",
    });
    expect(store.getState().toast.toasts[0]).toMatchObject({
      type: "success",
      message: publish ? "Announcement published" : "Announcement revoked",
    });
    expect(onClose).toHaveBeenCalledTimes(publish ? 1 : 0);
    expect(backendApi.fetch).toHaveBeenCalledTimes(2);
    expect(backendApi.fetch).toHaveBeenLastCalledWith(
      "delegation/referenda/delegates",
      { page: 2, pageSize: 18, sort: "participation_rate" },
      { signal: expect.any(AbortSignal) },
    );
    expect(container.querySelector("output").textContent).toBe("37");
  },
);

it.each(["publish", "revoke"])(
  "does not refresh after a failed %s",
  async (action) => {
    nextApi.post.mockResolvedValueOnce({ error: { message: "Rejected" } });
    await submit(action);
    expect(store.getState().toast.toasts[0]).toMatchObject({
      type: "error",
      message: "Rejected",
    });
    expect(backendApi.fetch).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  },
);

it.each(["publish", "revoke"])(
  "refreshes the Democracy list and announcement address after %s",
  async (action) => {
    tab = "Democracy";
    await submit(action, { announcement: <AnnouncementAddress /> });
    const list = "delegation/democracy/delegates";
    const address = list + "/delegate";
    expect(backendApi.fetch.mock.calls.map(([path]) => path)).toEqual([
      list,
      address,
      list,
      address,
    ]);
    expect(backendApi.fetch.mock.calls[2][1]).toEqual({
      page: 2,
      pageSize: 18,
      sort: "participation_rate",
    });
  },
);

it("does not refresh OpenGov when a pending Democracy publish completes after a tab switch", async () => {
  tab = "Democracy";
  const pending = Promise.withResolvers();
  nextApi.post.mockReturnValueOnce(pending.promise);
  await submit("publish");
  tab = "Referenda";
  await act(async () =>
    root.render(
      <Provider store={store}>
        <DelegatesRefreshProvider>
          <List />
        </DelegatesRefreshProvider>
      </Provider>,
    ),
  );
  await act(async () => pending.resolve({}));
  expect(backendApi.fetch.mock.calls.map(([path]) => path)).toEqual([
    "delegation/democracy/delegates",
    "delegation/referenda/delegates",
  ]);
  expect(onClose).toHaveBeenCalledTimes(1);
});
