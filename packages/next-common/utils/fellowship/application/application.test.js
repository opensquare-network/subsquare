import { expect, it } from "vitest";
import { DAY } from "next-common/utils/consts/time";
import normalize from "next-common/utils/viewfuncs/fellowshipApplication/normalizeFellowshipApplicationListItem";
import { getApplicationId } from "./detailConfig";
import { getTerminationActions } from "./termination";

const objectId = "6b0d81bcdd23fcce61f61826";
it.each([
  [{ applicationUid: 0, _id: objectId }, "0"],
  [{ applicationUid: "32" }, "32"],
  [{ _id: objectId }, objectId],
  [{ id: 42 }, null],
  [{ applicationUid: "abc" }, null],
])("builds a valid application path for %j", (post, id) => {
  expect(getApplicationId(post)).toBe(id);
  expect(normalize(post).detailLink).toBe(
    id ? `/fellowship/applications/${id}` : null,
  );
});

const start = Date.parse("2026-01-01T12:00:00Z");
const post = { status: "new", createdAt: new Date(start).toISOString() };
function enabled(record, roles, age = 30 * DAY) {
  return getTerminationActions(record, roles, start + age)
    .filter((x) => !x.disabled)
    .map((x) => x.type);
}
it.each(["invalid", "inducted", "rejected", "timedOut", "closed", undefined])(
  "hides termination actions for %s applications",
  (status) => {
    expect(
      getTerminationActions({ status }, { isAdmin: true, isAuthor: true }),
    ).toEqual([]);
  },
);
it("applies the backend 30-day threshold inclusively for admins", () => {
  const admin = { isAdmin: true };
  expect(enabled(post, admin, 30 * DAY - 1)).toEqual([
    "rejected",
    "invalid",
    "closed",
  ]);
  expect(enabled(post, admin)).toEqual([
    "rejected",
    "invalid",
    "timedOut",
    "closed",
  ]);
  expect(enabled({ ...post, createdAt: null }, admin)).not.toContain(
    "timedOut",
  );
  expect(enabled({ ...post, createdAt: "invalid" }, admin)).not.toContain(
    "timedOut",
  );
});
it("allows a proposer to close their application without admin privileges", () => {
  expect(enabled(post, { isAuthor: true })).toEqual(["closed"]);
  expect(enabled(post, {})).toEqual([]);
});
