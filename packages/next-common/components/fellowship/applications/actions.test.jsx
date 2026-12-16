// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import nextApi from "next-common/services/nextApi";
import { usePost } from "next-common/context/post";
import { useFellowshipCanInductMember } from "next-common/hooks/fellowship/useFellowshipCanInductMember";
import useTxSubmission from "next-common/components/common/tx/useTxSubmission";
import TerminateApplicationPopup from "next-common/components/terminateApplicationPopup";
import Induct from "./induct";

const dispatch = vi.fn(),
  reloadPost = vi.fn(),
  ensureLogin = vi.fn(),
  onClose = vi.fn(),
  induct = vi.fn();
vi.mock("react-redux", () => ({ useDispatch: () => dispatch }));
vi.mock("next-common/context/post", () => ({ usePost: vi.fn() }));
vi.mock("next-common/context/post/usePostApiPath", () => ({
  default: () => "fellowship/applications",
}));
vi.mock("next-common/sima/context/articleActions", () => ({
  useArticleActions: () => ({ reloadPost }),
}));
vi.mock("next-common/hooks/useEnsureLogin", () => ({
  useEnsureLogin: () => ({ ensureLogin }),
}));
vi.mock("next-common/context/api", () => ({
  useContextApi: () => ({ tx: { fellowshipCore: { induct } } }),
}));
vi.mock("next-common/context/connectedAccount", () => ({
  useConnectedAccount: () => ({ address: "member" }),
}));
vi.mock("next-common/context/collectives/collectives", () => ({
  useCoreFellowshipPallet: () => "fellowshipCore",
}));
vi.mock("next-common/components/common/tx/useTxSubmission", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/hooks/fellowship/useFellowshipCanInductMember", () => ({
  useFellowshipCanInductMember: vi.fn(),
}));
vi.mock("next-common/components/popupWithSigner/signerPopupWrapper", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/popup/wrapper/Popup", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/common/tx/submitButton", () => ({
  default: ({ onClick, disabled, loading, children }) => (
    <button data-submit="" disabled={disabled || loading} onClick={onClick}>
      {children}
    </button>
  ),
}));
vi.mock("next-common/lib/button/primary", () => ({ default: "button" }));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newErrorToast: (message) => ({ error: message }),
  newSuccessToast: (message) => ({ success: message }),
}));
vi.mock("next-common/services/nextApi", () => ({
  default: { post: vi.fn(), patch: vi.fn() },
}));
const objectId = "6b0d81bcdd23fcce61f61826";
let root, container;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  usePost.mockReturnValue({ _id: objectId, applicationUid: 0 });
  useTxSubmission.mockReturnValue({ doSubmit: vi.fn() });
  useFellowshipCanInductMember.mockReturnValue(true);
  ensureLogin.mockResolvedValue(true);
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
function renderInduct() {
  act(() => root.render(<Induct address="applicant" />));
  return useTxSubmission.mock.lastCall[0];
}
async function confirm() {
  act(() =>
    root.render(
      <TerminateApplicationPopup finalState="closed" onClose={onClose} />,
    ),
  );
  await act(async () => container.querySelector("[data-submit]").click());
}

it("waits for the correct application status refresh before reloading the post", async () => {
  const pending = Promise.withResolvers();
  nextApi.patch.mockReturnValueOnce(pending.promise);
  const { getTxFunc, onInBlock } = renderInduct();
  getTxFunc();
  expect(induct).toHaveBeenCalledWith("applicant");
  let done;
  act(() => {
    done = onInBlock();
  });
  expect(nextApi.patch).toHaveBeenCalledWith(
    "fellowship/applications/0/refresh-status",
  );
  expect(reloadPost).not.toHaveBeenCalled();
  expect(container.querySelector("button").disabled).toBe(true);
  await act(async () => {
    pending.resolve({ result: { result: "success" } });
    await done;
  });
  expect(reloadPost).toHaveBeenCalledOnce();
});
it("uses ObjectId when the application UID is absent and handles refresh errors", async () => {
  usePost.mockReturnValue({ _id: objectId });
  nextApi.patch.mockResolvedValue({ error: { message: "failed" } });
  const { onInBlock } = renderInduct();
  await act(async () => onInBlock());
  expect(nextApi.patch).toHaveBeenCalledWith(
    `fellowship/applications/${objectId}/refresh-status`,
  );
  expect(reloadPost).not.toHaveBeenCalled();
  expect(dispatch).toHaveBeenCalledWith({ error: "failed" });
});
it("ignores a delayed refresh response after navigation", async () => {
  const pending = Promise.withResolvers();
  nextApi.patch.mockReturnValueOnce(pending.promise);
  const { onInBlock } = renderInduct();
  let done;
  act(() => {
    done = onInBlock();
  });
  act(() => root.render(null));
  pending.resolve({ result: {} });
  await done;
  expect(reloadPost).not.toHaveBeenCalled();
  expect(dispatch).not.toHaveBeenCalled();
});
it("keeps the membership guard on induction", () => {
  useFellowshipCanInductMember.mockReturnValue(false);
  renderInduct();
  expect(container.querySelector("button").disabled).toBe(true);
});
it("cancels termination if login was dismissed", async () => {
  ensureLogin.mockResolvedValue(false);
  await confirm();
  expect(nextApi.post).not.toHaveBeenCalled();
  expect(reloadPost).not.toHaveBeenCalled();
});
it("does not submit a termination after navigating during login", async () => {
  const pending = Promise.withResolvers();
  ensureLogin.mockReturnValue(pending.promise);
  await confirm();
  act(() => root.render(null));
  await act(async () => pending.resolve(true));
  expect(nextApi.post).not.toHaveBeenCalled();
});
it("reloads the current post only after successful termination", async () => {
  nextApi.post
    .mockResolvedValueOnce({ error: { message: "denied" } })
    .mockResolvedValueOnce({ result: { status: "closed" } });
  await confirm();
  expect(dispatch).toHaveBeenCalledWith({ error: "denied" });
  expect(onClose).not.toHaveBeenCalled();
  expect(reloadPost).not.toHaveBeenCalled();
  await confirm();
  expect(nextApi.post).toHaveBeenCalledWith(
    "fellowship/applications/0/terminate",
    { finalState: "closed" },
  );
  expect(onClose).toHaveBeenCalledOnce();
  expect(reloadPost).toHaveBeenCalledOnce();
});
