// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePageProps } from "next-common/context/page";
import { usePost } from "next-common/context/post";
import nextApi from "next-common/services/nextApi";
import Poll from "./index";

const ensureLogin = vi.fn(),
  replace = vi.fn(),
  dispatch = vi.fn();
vi.mock("next/router", () => ({
  useRouter: () => ({ asPath: "/posts/0?page=2", replace }),
}));
vi.mock("react-redux", () => ({ useDispatch: () => dispatch }));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newErrorToast: (message) => ({ message }),
}));
vi.mock("next-common/services/nextApi", () => ({ default: { put: vi.fn() } }));
vi.mock("next-common/hooks/useEnsureLogin", () => ({
  useEnsureLogin: () => ({ ensureLogin }),
}));
vi.mock("next-common/context/page", () => ({ usePageProps: vi.fn() }));
vi.mock("next-common/context/post", () => ({ usePost: vi.fn() }));
vi.mock("./header", () => ({
  default: ({ expired }) => (expired ? "Expired" : "Active"),
}));
vi.mock("./options", () => ({
  default: ({ options, selectable, setSelectedOption }) =>
    options.map((option) => (
      <button
        key={option}
        disabled={!selectable}
        onClick={() => setSelectedOption(option)}
      >
        {option}
      </button>
    )),
}));
vi.mock("./voteButton", () => ({
  default: ({ onClick, disabled, isSubmitting }) => (
    <button
      data-submit=""
      onClick={onClick}
      disabled={disabled || isSubmitting}
    >
      Vote
    </button>
  ),
}));

const poll = { _id: "poll1", expiresTime: 10000, options: ["A", "B"] };
let container, root;
function render(current = poll, props = {}) {
  usePost.mockReturnValue({ poll: current });
  usePageProps.mockReturnValue({
    detail: { poll: current },
    votes: { A: 1 },
    myVote: { option: "A" },
    ...props,
  });
  act(() => root.render(<Poll />));
}
function submitButton() {
  return container.querySelector("[data-submit]");
}
function select() {
  act(() => container.querySelectorAll("button")[1].click());
}
async function vote() {
  select();
  await act(async () => submitButton().click());
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  vi.setSystemTime(1000);
  container = document.createElement("div");
  root = createRoot(container);
  ensureLogin.mockResolvedValue(true);
  nextApi.put.mockResolvedValue({ result: true });
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("keeps a prior vote disabled and refreshes the same URL after changing it", async () => {
  render();
  expect(submitButton().disabled).toBe(true);
  act(() => container.querySelector("button").click());
  expect(submitButton().disabled).toBe(true);
  await vote();
  expect(nextApi.put).toHaveBeenCalledWith("polls/poll1/vote", { option: "B" });
  expect(replace).toHaveBeenCalledWith("/posts/0?page=2");
});
it("cancels pending login on navigation and resets the selected option", async () => {
  const login = Promise.withResolvers();
  ensureLogin.mockReturnValueOnce(login.promise);
  render();
  await vote();
  expect(submitButton().disabled).toBe(true);
  render({ ...poll, _id: "poll2" });
  await act(async () => login.resolve(true));
  expect(nextApi.put).not.toHaveBeenCalled();
  expect(submitButton().disabled).toBe(true);
});
it.each([{ result: true }, { error: { message: "late" } }])(
  "ignores a late vote response %j on a different post",
  async (response) => {
    const old = Promise.withResolvers();
    nextApi.put.mockReturnValueOnce(old.promise);
    render();
    await vote();
    render({ ...poll, _id: "poll2" });
    await act(async () => old.resolve(response));
    expect(replace).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  },
);
it("stops accepting votes if the poll expires during login", async () => {
  const login = Promise.withResolvers();
  ensureLogin.mockReturnValueOnce(login.promise);
  render();
  await vote();
  act(() => vi.advanceTimersByTime(9000));
  expect(submitButton()).toBeNull();
  expect(container.textContent).toContain("Expired");
  await act(async () => login.resolve(true));
  expect(nextApi.put).not.toHaveBeenCalled();
});
it("handles a 30-day deadline and clears the timer on unmount", () => {
  const duration = 30 * 24 * 60 * 60 * 1000;
  render({ ...poll, expiresTime: Date.now() + duration });
  act(() => vi.advanceTimersByTime(duration - 1));
  expect(submitButton()).not.toBeNull();
  act(() => vi.advanceTimersByTime(1));
  expect(submitButton()).toBeNull();
  render({ ...poll, _id: "other", expiresTime: Date.now() + 1000 });
  expect(vi.getTimerCount()).toBe(1);
  act(() => root.render(null));
  expect(vi.getTimerCount()).toBe(0);
});
it("shows a failed vote without reloading and allows retry", async () => {
  nextApi.put.mockResolvedValueOnce({ error: { message: "failed" } });
  render();
  await vote();
  expect(dispatch).toHaveBeenCalledWith({ message: "failed" });
  expect(replace).not.toHaveBeenCalled();
  expect(submitButton().disabled).toBe(false);
});
it("does not use a previous poll's totals or show a poll without results", () => {
  render(poll, { votes: null });
  expect(container.textContent).toBe("");
  render(poll, { detail: { poll: { _id: "old" } } });
  expect(container.textContent).toBe("");
  render(poll, { votes: {} });
  expect(submitButton()).not.toBeNull();
});
