import { configureStore } from "@reduxjs/toolkit";
import { beforeEach, expect, it, vi } from "vitest";
import fetchMultisigs, {
  fetchMultisigsCount,
} from "next-common/services/multisig";
import multisig, {
  clearMyMultisigsData,
  fetchMyMultisigs,
  fetchMyMultisigsCount,
  myMultisigsSelector,
  myMultisigsCountSelector,
} from "./multisigSlice";
import { newErrorToast } from "./toastSlice";

vi.mock("next-common/services/multisig", () => ({
  default: vi.fn(),
  fetchMultisigsCount: vi.fn(),
}));
vi.mock("./toastSlice", () => ({
  newErrorToast: vi.fn(() => ({ type: "toast" })),
}));
const response = (id, total = 35) => ({
  result: { data: { multisigs: { total, multisigs: id ? [{ id }] : [] } } },
});
let store;
const list = (address = "Alice", page = 1, chain = "polkadot", size = 15) =>
  store.dispatch(fetchMyMultisigs(chain, address, page, size));
const count = (address = "Alice", chain = "polkadot") =>
  store.dispatch(fetchMyMultisigsCount(chain, address));
const state = () => store.getState().multisig;
it("skips history and count requests in a common-only store", async () => {
  store = configureStore({ reducer: { chain: () => ({}) } });
  await Promise.all([list(), count()]);
  expect(fetchMultisigs).not.toHaveBeenCalled();
  expect(fetchMultisigsCount).not.toHaveBeenCalled();
});

it("hides previous rows while another page is loading but keeps pagination totals", async () => {
  await list();
  const next = list("Alice", 2);
  expect(myMultisigsSelector(store.getState(), "polkadot", "Alice")).toBeNull();
  expect(state().myMultisigs.total).toBe(35);
  await next;
  expect(myMultisigsSelector(store.getState(), "polkadot", "Alice").page).toBe(
    2,
  );
});
beforeEach(() => {
  vi.resetAllMocks();
  store = configureStore({ reducer: { multisig } });
  fetchMultisigs.mockResolvedValue(response("current"));
  fetchMultisigsCount.mockResolvedValue(response(null, 4));
});

it("rejects late pages even after revisiting the same page", async () => {
  const old = Promise.withResolvers(),
    middle = Promise.withResolvers();
  fetchMultisigs
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(middle.promise);
  const first = list(),
    second = list("Alice", 2);
  await list();
  old.resolve(response("old"));
  middle.resolve(response("middle"));
  await Promise.all([first, second]);
  expect(state().myMultisigs).toEqual({
    page: 1,
    pageSize: 15,
    total: 35,
    items: [{ id: "current" }],
  });
});
it("keeps list and count independent for one signer but drops both on an owner change", async () => {
  await Promise.all([list(), count()]);
  expect(state().myMultisigsCount).toBe(4);
  expect(myMultisigsSelector(store.getState(), "polkadot", "Bob")).toBeNull();
  expect(
    myMultisigsCountSelector(store.getState(), "kusama", "Alice"),
  ).toBeNull();
  const change = count("Bob");
  expect(state().myMultisigs).toBeNull();
  await change;
  await list("Bob", 1, "kusama");
  expect(state().myMultisigsCount).toBeNull();
});
it("does not restore history or count after logout", async () => {
  const reads = [list(), count()];
  store.dispatch(clearMyMultisigsData());
  await Promise.all(reads);
  expect(state()).toMatchObject({ myMultisigs: null, myMultisigsCount: null });
});
it("supersedes count requests and ignores an obsolete list failure", async () => {
  const late = Promise.withResolvers(),
    error = Promise.withResolvers();
  fetchMultisigsCount.mockReturnValueOnce(late.promise);
  fetchMultisigs.mockReturnValueOnce(error.promise);
  const reads = [count(), list()];
  await count();
  await list("Alice", 2);
  late.resolve(response(null, 8));
  error.resolve({ error: { message: "late" } });
  await Promise.all(reads);
  expect(state().myMultisigsCount).toBe(4);
  expect(newErrorToast).not.toHaveBeenCalled();
});
it("does not issue reads for a missing account or chain", async () => {
  await list(null);
  await count("Alice", null);
  expect(fetchMultisigs).not.toHaveBeenCalled();
  expect(fetchMultisigsCount).not.toHaveBeenCalled();
});
it("keeps confirmed values on failed refresh and accepts a real zero", async () => {
  await Promise.all([list(), count()]);
  fetchMultisigs.mockResolvedValueOnce({
    result: { errors: [{ message: "offline" }] },
  });
  fetchMultisigsCount.mockResolvedValueOnce({ result: { data: {} } });
  await Promise.all([list(), count()]);
  expect(state().myMultisigs.total).toBe(35);
  expect(state().myMultisigsCount).toBe(4);
  fetchMultisigs.mockResolvedValueOnce(response(null, 0));
  fetchMultisigsCount.mockResolvedValueOnce(response(null, 0));
  await Promise.all([list(), count()]);
  expect(state().myMultisigs).toMatchObject({ items: [], total: 0 });
  expect(state().myMultisigsCount).toBe(0);
});
it("distinguishes failed page loads from empty history and recovers on retry", async () => {
  await list();
  fetchMultisigs.mockRejectedValueOnce(Error("failed"));
  await list("Alice", 2);
  expect(state().listFailed).toBe(true);
  expect(newErrorToast).toHaveBeenCalledWith("failed");
  await list("Alice", 2);
  expect(state().listFailed).toBe(false);
  expect(state().myMultisigs.page).toBe(2);
});
it("only accepts the latest page size and does not reset the count on pagination", async () => {
  const late = Promise.withResolvers();
  fetchMultisigs.mockReturnValueOnce(late.promise);
  const old = list();
  await count();
  await list("Alice", 1, "polkadot", 30);
  late.resolve(response("old"));
  await old;
  expect(state().myMultisigs.pageSize).toBe(30);
  expect(state().myMultisigsCount).toBe(4);
});
