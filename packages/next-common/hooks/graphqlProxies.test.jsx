// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { ApolloClient } from "@apollo/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useAllGraphqlProxies from "./useAllGraphqlProxies";
import useFetchProfileProxies, {
  useFetchMyProfileProxies,
  useFetchReceivedProfileProxies,
} from "./profile/useFetchProfileProxies";

vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({
    subsquareGraphql: { domain: "polkadot-gh-api", intime: { proxy: true } },
  }),
}));
vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => "a",
}));

const proxy = { delegator: "a", delegatee: "b", proxyType: "Any", delay: 0 };
const empty = { items: [], total: 0 };
const fetchMock = vi.fn();
let root, renders;

function Probe({ useProxies, filters }) {
  renders.push(useProxies(filters));
  return null;
}

async function show(filters, useProxies = useFetchProfileProxies) {
  await act(async () => {
    root.render(<Probe useProxies={useProxies} filters={filters} />);
  });
  return renders.at(-1);
}

function response(proxies) {
  return Response.json({ data: { proxies } });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fetchMock.mockReset());
  root = createRoot(document.createElement("div"));
  renders = [];
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  ["delegator", useFetchMyProfileProxies],
  ["delegatee", useFetchReceivedProfileProxies],
])("queries only the profile %s and maps the proxy type", async (key, hook) => {
  fetchMock.mockResolvedValueOnce(response([proxy]));
  const result = await show(undefined, hook);
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe("https://polkadot-gh-api.subsquare.io/graphql");
  const { variables, operationName } = JSON.parse(options.body);
  expect(operationName).toBe("ProfileProxiesQuery");
  expect(variables).toEqual({ [key]: "a" });
  expect(renders[0]).toEqual({ isLoading: true, failed: false, data: empty });
  expect(result).toEqual({
    isLoading: false,
    failed: false,
    data: { items: [{ ...proxy, type: "Any" }], total: 1 },
  });
});

it("keeps both filters and avoids a new read on an equivalent render", async () => {
  const query = vi
    .spyOn(ApolloClient.prototype, "query")
    .mockResolvedValue({ data: { proxies: [] } });
  await show({ delegator: "a", delegatee: "b" });
  const result = await show({ delegator: "a", delegatee: "b" });
  expect(query).toHaveBeenCalledTimes(1);
  expect(query).toHaveBeenCalledWith(
    expect.objectContaining({
      fetchPolicy: "no-cache",
      variables: { delegator: "a", delegatee: "b" },
    }),
  );
  expect(result).toEqual({ isLoading: false, failed: false, data: empty });
});

it("uses the unfiltered explorer operation and preserves its raw rows", async () => {
  fetchMock.mockResolvedValueOnce(response([proxy]));
  const result = await show(undefined, useAllGraphqlProxies);
  const { operationName, variables } = JSON.parse(
    fetchMock.mock.calls[0][1].body,
  );
  expect(operationName).toBe("AllProxiesQuery");
  expect(variables).toEqual({});
  expect(result).toMatchObject({ loading: false, proxies: [proxy] });
});

it.each([
  ["network", () => Promise.reject(new Error("offline"))],
  ["GraphQL", () => Response.json({ errors: [{ message: "unavailable" }] })],
])(
  "reports a %s failure and recovers on a successful empty result",
  async (_, fail) => {
    fetchMock.mockImplementationOnce(fail).mockResolvedValueOnce(response([]));
    expect(await show({ delegator: "a" })).toEqual({
      isLoading: false,
      failed: true,
      data: empty,
    });
    expect(await show({ delegator: "b" })).toEqual({
      isLoading: false,
      failed: false,
      data: empty,
    });
  },
);

it("distinguishes failed explorer reads from empty lists", async () => {
  fetchMock.mockRejectedValueOnce(new Error("offline"));
  expect(await show(undefined, useAllGraphqlProxies)).toMatchObject({
    loading: false,
    failed: true,
  });
});

it("keeps successful empty explorer reads distinct from failures", async () => {
  fetchMock.mockResolvedValueOnce(response([]));
  expect(await show(undefined, useAllGraphqlProxies)).toMatchObject({
    loading: false,
    failed: false,
    proxies: [],
  });
});
