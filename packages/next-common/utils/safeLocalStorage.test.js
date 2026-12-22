import { afterEach, expect, it, vi } from "vitest";
import storage from "./safeLocalStorage";

afterEach(() => vi.unstubAllGlobals());

function mockStorage() {
  const items = new Map([["__storage_test__", "user data"]]);
  const local = {
    getItem: vi.fn((key) => items.get(key) ?? null),
    setItem: vi.fn((key, value) => items.set(key, value)),
    removeItem: vi.fn((key) => items.delete(key)),
    clear: vi.fn(() => items.clear()),
  };
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("localStorage", local);
  return local;
}

it.each([
  ["getItem", ["node"], null],
  ["setItem", ["node", "a"], false],
  ["removeItem", ["node"], false],
  ["clear", [], false],
])("%s handles a blocked localStorage getter", (method, args, fallback) => {
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("localStorage", undefined);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("Access denied", "SecurityError");
    },
  });

  expect(storage[method](...args)).toBe(fallback);
});

it("handles missing browser globals during SSR", () => {
  vi.stubGlobal("localStorage", undefined);
  delete globalThis.localStorage;
  expect(storage.getItem("node")).toBeNull();
  expect(storage.setItem("node", "a")).toBe(false);
  expect(storage.removeItem("node")).toBe(false);
  expect(storage.clear()).toBe(false);
});

it("does not use server-side storage during SSR", () => {
  const local = mockStorage();
  vi.stubGlobal("window", undefined);
  expect(storage.getItem("__storage_test__")).toBeNull();
  expect(storage.setItem("node", "a")).toBe(false);
  expect(storage.removeItem("node")).toBe(false);
  expect(storage.clear()).toBe(false);
  for (const method of Object.values(local)) {
    expect(method).not.toHaveBeenCalled();
  }
});

it("only performs the requested operations and preserves existing keys", () => {
  const local = mockStorage();
  expect(storage.getItem("node")).toBeNull();
  expect(storage.setItem("node", false)).toBe(true);
  expect(storage.getItem("node")).toBe("false");
  expect(storage.removeItem("node")).toBe(true);
  expect(storage.getItem("node")).toBeNull();
  expect(storage.getItem("__storage_test__")).toBe("user data");
  expect(storage.clear()).toBe(true);
  expect(storage.getItem("__storage_test__")).toBeNull();
  expect(local.setItem).toHaveBeenCalledExactlyOnceWith("node", "false");
  expect(local.removeItem).toHaveBeenCalledExactlyOnceWith("node");
  expect(local.clear).toHaveBeenCalledOnce();
});

it("allows reads and cleanup when the quota is full", () => {
  const local = mockStorage();
  local.setItem.mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  expect(storage.setItem("node", "a")).toBe(false);
  expect(storage.getItem("__storage_test__")).toBe("user data");
  expect(storage.removeItem("__storage_test__")).toBe(true);
  expect(storage.clear()).toBe(true);
  expect(local.setItem).toHaveBeenCalledOnce();
});

it("can read from read-only storage and handles failed reads", () => {
  const local = mockStorage();
  const deny = () => {
    throw new DOMException("Access denied", "SecurityError");
  };
  local.setItem.mockImplementation(deny);
  local.removeItem.mockImplementation(deny);
  local.clear.mockImplementation(deny);
  expect(storage.getItem("__storage_test__")).toBe("user data");
  expect(storage.setItem("node", "a")).toBe(false);
  expect(storage.removeItem("node")).toBe(false);
  expect(storage.clear()).toBe(false);
  local.getItem.mockImplementation(deny);
  expect(storage.getItem("node")).toBeNull();
});

it("rejects non-string keys without touching storage", () => {
  const local = mockStorage();
  expect(storage.getItem(null)).toBeNull();
  expect(storage.setItem(0, "a")).toBe(false);
  expect(storage.removeItem(undefined)).toBe(false);
  for (const method of Object.values(local)) {
    expect(method).not.toHaveBeenCalled();
  }
});
