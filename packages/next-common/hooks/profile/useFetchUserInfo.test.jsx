// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import useFetchUserInfo from "./useFetchUserInfo";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

let root;
let current;

function Probe({ address, initialUser }) {
  current = useFetchUserInfo(address, { initialUser });
  return null;
}

async function show(props) {
  await act(async () => root.render(<Probe {...props} />));
}

async function flush() {
  await act(async () => {});
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  backendApi.fetch.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("loads user info when no server user is provided", async () => {
  const deferred = Promise.withResolvers();
  backendApi.fetch.mockReturnValue(deferred.promise);

  await show({ address: "addr-a" });
  expect(backendApi.fetch).toHaveBeenCalledWith("users/addr-a");
  expect(current.isLoading).toBe(true);
  expect(current.user).toBeNull();

  deferred.resolve({ result: { username: "Alice", bio: "hi" } });
  await flush();
  expect(current.isLoading).toBe(false);
  expect(current.user).toEqual({ username: "Alice", bio: "hi" });
});

it("uses the server user without requesting it again", async () => {
  backendApi.fetch.mockResolvedValue({ result: { username: "Fresh" } });
  const serverUser = { username: "FromSSR" };

  await show({ address: "addr-a", initialUser: serverUser });
  await flush();

  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(current.isLoading).toBe(false);
  expect(current.user).toBe(serverUser);
});

it("refreshes the user through fetch after a mutation", async () => {
  const serverUser = { username: "FromSSR", isMuted: false };
  backendApi.fetch.mockResolvedValue({
    result: { username: "FromSSR", isMuted: true },
  });

  await show({ address: "addr-a", initialUser: serverUser });
  await act(async () => {
    await current.fetch();
  });

  expect(backendApi.fetch).toHaveBeenCalledWith("users/addr-a");
  expect(current.user).toEqual({ username: "FromSSR", isMuted: true });
  expect(current.isLoading).toBe(false);
});

it("ignores a late response from the previous address", async () => {
  const oldRequest = Promise.withResolvers();
  const newRequest = Promise.withResolvers();
  backendApi.fetch.mockImplementation((path) =>
    path === "users/addr-a" ? oldRequest.promise : newRequest.promise,
  );

  await show({ address: "addr-a" });
  await show({ address: "addr-b" });
  expect(current.user).toBeNull();
  expect(current.isLoading).toBe(true);

  newRequest.resolve({ result: { username: "Bob" } });
  await flush();
  expect(current.user).toEqual({ username: "Bob" });

  oldRequest.resolve({ result: { username: "Alice" } });
  await flush();
  expect(current.user).toEqual({ username: "Bob" });
  expect(current.isLoading).toBe(false);
});

it("switches to the new address server user without showing the old user", async () => {
  const oldRequest = Promise.withResolvers();
  backendApi.fetch.mockReturnValue(oldRequest.promise);

  await show({ address: "addr-a" });
  const bob = { username: "Bob" };
  await show({ address: "addr-b", initialUser: bob });
  expect(current.user).toBe(bob);
  expect(current.isLoading).toBe(false);

  oldRequest.resolve({ result: { username: "Alice" } });
  await flush();
  expect(current.user).toBe(bob);
});

it("settles loading after a failed request", async () => {
  backendApi.fetch.mockRejectedValue(new Error("boom"));

  await show({ address: "addr-a" });
  await flush();

  expect(current.isLoading).toBe(false);
  expect(current.user).toBeNull();
});

it("does not request without an address", async () => {
  await show({ address: null });
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(current.isLoading).toBe(false);
  expect(current.user).toBeNull();
});
