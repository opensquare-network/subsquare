import { beforeEach, expect, it, vi } from "vitest";
import { getPapi } from "next-common/services/chain/papi";

vi.mock("../getChainApi", () => ({ getChainApi: vi.fn() }));
vi.mock("../consts/settings", () => ({
  default: () => ({ endpoints: [{ url: "hub-a" }, { url: "hub-b" }] }),
}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/chain", () => ({ getAssetHubChain: () => "hub" }));
vi.mock("next-common/services/chain/papi", () => ({ getPapi: vi.fn() }));
vi.mock("next-common/services/chain/apis/options", () => ({
  getXcmPaymentApiRuntime: vi.fn(),
}));

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  getPapi.mockImplementation(() => ({ api: {}, client: {} }));
});

it.each(["api", "client"])(
  "shares the same pair when %s is requested first",
  async (first) => {
    const { getAssetHubPapi, getAssetHubPapiClient } = await import("./index");
    const initial =
      first === "api" ? getAssetHubPapi() : getAssetHubPapiClient();
    const [value, api, client, secondApi, secondClient] = await Promise.all([
      initial,
      getAssetHubPapi(),
      getAssetHubPapiClient(),
      getAssetHubPapi(),
      getAssetHubPapiClient(),
    ]);
    expect(getPapi).toHaveBeenCalledTimes(1);
    expect(getPapi).toHaveBeenCalledWith(["hub-a", "hub-b"]);
    expect(value).toBe(first === "api" ? api : client);
    expect(api).toBe(getPapi.mock.results[0].value.api);
    expect(client).toBe(getPapi.mock.results[0].value.client);
    expect(secondApi).toBe(api);
    expect(secondClient).toBe(client);
    expect(await getAssetHubPapi()).toBe(api);
    expect(await getAssetHubPapiClient()).toBe(client);
    expect(getPapi).toHaveBeenCalledTimes(1);
  },
);

it("allows a new attempt after synchronous client creation fails", async () => {
  const { getAssetHubPapi, getAssetHubPapiClient } = await import("./index");
  getPapi.mockImplementationOnce(() => {
    throw new Error("offline");
  });
  await expect(getAssetHubPapiClient()).rejects.toThrow("offline");
  const api = await getAssetHubPapi();
  const client = await getAssetHubPapiClient();
  expect(getPapi).toHaveBeenCalledTimes(2);
  expect(api).toBe(getPapi.mock.results[1].value.api);
  expect(client).toBe(getPapi.mock.results[1].value.client);
});
