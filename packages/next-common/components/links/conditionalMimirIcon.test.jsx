// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePathname } from "next/navigation";
import ConditionalMimirIcon from "./conditionalMimirIcon";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ multisigApiPrefix: "ahp-gh-api", assethubMigration: true }),
}));
vi.mock("next-common/services/nextApi", () => ({ backendApi: {} }));
vi.mock("next-common/hooks/apollo", () =>
  import("next-common/hooks/apollo/multisig"),
);
vi.mock("@osn/icons/subsquare", () => ({ LinkMimir: () => null }));
vi.mock("./iconLink", () => ({
  default: ({ href }) => {
    links.push(href);
    return <a href={href}>Mimir</a>;
  },
}));

const multisig = { signatories: ["x", "y"], threshold: 2 };
const fetchMock = vi.fn();
let container, root, links;

function response(multisigAddress) {
  return Response.json({ data: { multisigAddress } });
}

async function show(address, path = `/user/${address}`) {
  usePathname.mockReturnValue(path);
  await act(async () =>
    root.render(<ConditionalMimirIcon address={address} />),
  );
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fetchMock.mockReset());
  container = document.createElement("div");
  root = createRoot(container);
  links = [];
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("keeps the profile network and account in the Mimir link", async () => {
  fetchMock.mockResolvedValueOnce(response(multisig));
  await show("a", "/user/a/identity");
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe("https://ahp-gh-api.statescan.io/graphql");
  expect(JSON.parse(options.body)).toMatchObject({
    operationName: "GetMultisigAddress",
    variables: { account: "a" },
  });
  expect(container.querySelector("a")?.href).toBe(
    "https://app.mimir.global/?address=a&network=polkadot",
  );
});

it.each([
  ["a", "/delegation"],
  ["a", "/users"],
  ["a", null],
  ["", "/user/a"],
])("skips the query for address '%s' on %s", async (address, path) => {
  fetchMock.mockImplementation(async () => response(multisig));
  await show(address, path);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(links).toEqual([]);
});

it("never renders a link for an ordinary account after visiting a multisig", async () => {
  const pending = Promise.withResolvers();
  fetchMock
    .mockResolvedValueOnce(response(multisig))
    .mockReturnValueOnce(pending.promise);
  await show("a");
  expect(container.textContent).toBe("Mimir");
  links = [];
  await show("b");
  expect(container.textContent).toBe("");
  await act(async () => pending.resolve(response(null)));
  expect(links).toEqual([]);
  expect(container.textContent).toBe("");
});

it("ignores a late multisig result after the account changes", async () => {
  const pending = Promise.withResolvers();
  fetchMock
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(response(null));
  await show("a");
  await show("b");
  await act(async () => pending.resolve(response(multisig)));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(links).toEqual([]);
});

it("clears the link on leaving the profile and keeps it hidden on a failed lookup", async () => {
  fetchMock
    .mockResolvedValueOnce(response(multisig))
    .mockRejectedValueOnce(new Error("offline"));
  await show("a");
  expect(container.textContent).toBe("Mimir");
  links = [];
  await show("a", "/delegation");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await show("b");
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(links).toEqual([]);
  expect(container.textContent).toBe("");
});
