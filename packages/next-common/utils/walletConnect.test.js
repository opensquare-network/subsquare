import { afterEach, expect, it, vi } from "vitest";
import {
  isWalletConnectEnabled,
  getWalletConnectProjectId,
} from "./walletConnect";

afterEach(() => vi.unstubAllEnvs());

it.each([undefined, "", "   "])("disables missing project ID %s", (id) => {
  vi.stubEnv("NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID", id);
  expect(isWalletConnectEnabled({ supportWalletconnect: true })).toBe(false);
});

it("requires chain support as well as a configured project", () => {
  vi.stubEnv("NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID", " test-project ");
  expect(getWalletConnectProjectId()).toBe("test-project");
  expect(isWalletConnectEnabled({})).toBe(false);
  expect(isWalletConnectEnabled({ supportWalletconnect: true })).toBe(true);
  expect(
    isWalletConnectEnabled({
      supportWalletconnect: true,
      wallets: { walletconnect: false },
    }),
  ).toBe(false);
});
