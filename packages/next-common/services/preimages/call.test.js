import { expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import queryPreimageAtBlock from "next-common/hooks/preimages/query";
import getCallByPreimageHash from "./call";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/hooks/preimages/query", () => ({ default: vi.fn() }));

it("falls back to the block API when the backend returns a null preimage", async () => {
  backendApi.fetch.mockResolvedValueOnce({ result: null });
  queryPreimageAtBlock.mockResolvedValueOnce({ toHex: () => "0xabcd" });
  const createType = vi.fn().mockReturnValue("decoded");
  const api = { registry: { createType } };
  expect(await getCallByPreimageHash(api, "0x1234")).toBe("decoded");
  expect(queryPreimageAtBlock).toHaveBeenCalledWith(api, "0x1234");
  expect(createType).toHaveBeenCalledWith("Proposal", "0xabcd");
});
