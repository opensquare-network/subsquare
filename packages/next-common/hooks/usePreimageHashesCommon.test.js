import { expect, it } from "vitest";
import { createCombinedHashes } from "./usePreimageHashesCommon";

it("prefers request status and preserves order and duplicates within each source", () => {
  const legacy = [
    ["0xcc", { deposit: 1 }],
    ["0xaa", { deposit: 2 }],
    ["0xcc", { deposit: 3 }],
  ];
  const current = [
    ["0xbb", { ticket: 4 }],
    ["0xaa", { ticket: 5 }],
    ["0xbb", { ticket: 6 }],
  ];
  expect(createCombinedHashes(legacy, current)).toEqual([
    { data: current[0], method: "requestStatusFor" },
    { data: current[1], method: "requestStatusFor" },
    { data: current[2], method: "requestStatusFor" },
    { data: legacy[0], method: "statusFor" },
    { data: legacy[2], method: "statusFor" },
  ]);
});

it("supports empty storage and either method alone", () => {
  const data = ["0x01", {}];
  expect(createCombinedHashes()).toEqual([]);
  expect(createCombinedHashes([data])).toEqual([{ data, method: "statusFor" }]);
  expect(createCombinedHashes(undefined, [data])).toEqual([
    { data, method: "requestStatusFor" },
  ]);
});

it("does not rescan the current hashes for every unmatched legacy entry", () => {
  let reads = 0;
  const current = Array.from({ length: 64 }, (_, i) => {
    const row = [null, {}];
    return Object.defineProperty(row, 0, {
      get() {
        reads++;
        return `new-${i}`;
      },
    });
  });
  const legacy = Array.from({ length: 64 }, (_, i) => [`old-${i}`, {}]);

  const combined = createCombinedHashes(legacy, current);

  expect(combined).toHaveLength(legacy.length + current.length);
  expect(reads).toBeLessThanOrEqual(current.length);
});
