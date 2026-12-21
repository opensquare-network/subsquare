import { afterEach, expect, it, vi } from "vitest";
import { fetchRelationshipIdentity } from "./identity";

vi.mock("next-common/services/nextApi", async () => {
  const { default: Api } = await import("../api");
  return { backendApi: new Api("https://backend.test/") };
});

afterEach(() => vi.unstubAllGlobals());

it("treats a Statescan 204 as an account without an identity", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
  );
  await expect(fetchRelationshipIdentity("kusama", "account")).resolves.toEqual(
    {
      info: undefined,
      subs: [],
    },
  );
});

it("keeps service errors distinct from missing identities", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("Unavailable", { status: 503 })),
  );
  await expect(
    fetchRelationshipIdentity("polkadot", "account"),
  ).rejects.toThrow("Unavailable");
});
