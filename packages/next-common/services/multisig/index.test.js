import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fetchAllMultisigs, fetchProfileMultisigsData } from "./index";

const API_URL = "https://multisig.test/graphql";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: vi.fn(() => ({ multisigApiPrefix: "ahp-gh-api" })),
}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("./url", () => ({
  default: () => API_URL,
  getRelayChainMultisigApiUrl: () => null,
}));

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(data) {
  return { ok: true, statusText: "OK", json: async () => data };
}

it("loads profile multisig summary and both active counts in one request", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    jsonResponse({
      data: {
        multisigAddress: { signatories: ["s1", "s2", "s3"], threshold: 2 },
        asMultisig: { total: 5 },
        asSignatory: { total: 4 },
      },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  const result = await fetchProfileMultisigsData("addr-a");

  expect(result).toEqual({
    summary: { badge: "2/3", signatories: ["s1", "s2", "s3"], threshold: 2 },
    activeCountAsMultisig: 5,
    activeCountAsSignatory: 4,
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe(API_URL);
  expect(options.method).toBe("POST");
  const body = JSON.parse(options.body);
  expect(body.operationName).toBe("GetProfileMultisigs");
  expect(body.variables).toEqual({ address: "addr-a" });
  expect(body.query).toContain("multisigAddress(account: $address)");
  expect(body.query).toContain("asMultisig: multisigs");
  expect(body.query).toContain("asSignatory: multisigs");
});

it("returns an empty profile summary when no multisig address exists", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      jsonResponse({
        data: {
          multisigAddress: null,
          asMultisig: { total: 0 },
          asSignatory: { total: 0 },
        },
      }),
    ),
  );

  await expect(fetchProfileMultisigsData("addr-a")).resolves.toEqual({
    summary: { badge: "", signatories: [], threshold: undefined },
    activeCountAsMultisig: 0,
    activeCountAsSignatory: 0,
  });
});

it("loads the multisig list with account or signatory variables", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    jsonResponse({
      data: { multisigs: { total: 1, offset: 15, limit: 15, multisigs: [] } },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  const result = await fetchAllMultisigs({
    search: "addr-a",
    queryType: "signatory",
    offset: 15,
    limit: 15,
  });

  expect(result).toEqual({ total: 1, offset: 15, limit: 15, multisigs: [] });
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body.operationName).toBe("GetAllMultisigs");
  expect(body.variables).toEqual({
    account: "",
    signatory: "addr-a",
    offset: 15,
    limit: 15,
  });
});

it("rejects failed HTTP and GraphQL responses", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({ ok: false, statusText: "Bad Gateway" })
      .mockResolvedValueOnce(
        jsonResponse({ errors: [{ message: "Resolver failed" }] }),
      ),
  );

  await expect(fetchProfileMultisigsData("addr-a")).rejects.toThrow(
    "Bad Gateway",
  );
  await expect(fetchAllMultisigs({ search: "addr-a" })).rejects.toThrow(
    "Resolver failed",
  );
});
