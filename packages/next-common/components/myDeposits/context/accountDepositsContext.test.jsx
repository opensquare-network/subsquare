// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePathname } from "next/navigation";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useDepositSources from "next-common/hooks/deposits/useDepositSources";
import AccountDepositsProvider, {
  useMyDeposits,
  useMyDepositsCount,
} from "./accountDepositsContext";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("next-common/hooks/deposits/useDepositSources", () => ({
  default: vi.fn(),
}));

const ADDRESS = "15oF4uVJwmo4TdGW7VfQxNLavjCXviqxT9S1MgbjMNHr6Sp5";

let root;
let deposits;
let count;

function Probe() {
  deposits = useMyDeposits();
  count = useMyDepositsCount();
  return null;
}

async function show(pathname, address = ADDRESS) {
  usePathname.mockReturnValue(pathname);
  useRealAddress.mockReturnValue(address);
  await act(async () =>
    root.render(
      <AccountDepositsProvider>
        <Probe />
      </AccountDepositsProvider>,
    ),
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  useDepositSources.mockReturnValue({ address: ADDRESS, count: 7 });
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("only activates deposit sources on the account deposits route", async () => {
  await show("/account/votes");
  expect(useDepositSources).toHaveBeenCalledWith({
    address: ADDRESS,
    active: false,
  });
  expect(deposits).toEqual({ address: ADDRESS, count: 7 });
  expect(count).toBe(7);

  await show("/account/deposits");
  expect(useDepositSources).toHaveBeenLastCalledWith({
    address: ADDRESS,
    active: true,
  });

  await show("/account/proxies");
  expect(useDepositSources).toHaveBeenLastCalledWith({
    address: ADDRESS,
    active: false,
  });
});

it("passes the connected account address to the deposit sources", async () => {
  const otherAddress = "14Gjs1TD93gnwEBfDMHoCgsuf1s2TVKUP6Z1qKmAZnZ8cW5q";
  await show("/account/deposits", otherAddress);
  expect(useDepositSources).toHaveBeenCalledWith({
    address: otherAddress,
    active: true,
  });

  await show("/account/deposits", null);
  expect(useDepositSources).toHaveBeenLastCalledWith({
    address: null,
    active: true,
  });
});
