import { expect, it, vi } from "vitest";
import { checkRoute, healthPaths, salePath } from "./check.mjs";

const target = {
  chain: "kusama",
  build: "release",
  origin: "http://localhost",
};
function documentData() {
  return {
    page: "/coretime/sales/[id]",
    buildId: target.build,
    props: {
      pageProps: {
        chain: target.chain,
        pageProperties: { props: { coretimeSale: { id: 30 } } },
      },
    },
  };
}

function html(data) {
  return new Response(`<script id="__NEXT_DATA__" type="application/json">
    ${JSON.stringify(data)}
  </script>`);
}

it.each(["polkadot", "kusama"])(
  "adds six Coretime routes and People for %s",
  (chain) => {
    expect(healthPaths(chain)).toEqual([
      "/coretime",
      "/coretime/sales/30",
      "/coretime/sales",
      "/coretime/cores",
      "/coretime/pool",
      "/coretime/regions",
      "/people",
    ]);
  },
);

it("leaves other sites' deployment checks unchanged", () => {
  expect(healthPaths("collectives")).toEqual([]);
  expect(healthPaths("westend")).toEqual([]);
});

it("requires a 200 document without redirects, with the expected sale", async () => {
  const read = vi.fn(async () => html(documentData()));
  await checkRoute(target, salePath, read);
  expect(read).toHaveBeenCalledWith(
    "http://localhost/coretime/sales/30",
    expect.objectContaining({ redirect: "error" }),
  );
});

it.each(["/coretime", "/coretime/sales/30", "/people"])(
  "fails the original HTTP 500 on %s",
  async (path) => {
    await expect(
      checkRoute(target, path, async () => new Response(null, { status: 500 })),
    ).rejects.toThrow(/500/);
  },
);

it.each([
  ["Next error", (data) => (data.err = { message: "server error" })],
  ["wrong page", (data) => (data.page = "/coretime")],
  ["stale build", (data) => (data.buildId = "old")],
  ["wrong chain", (data) => (data.props.pageProps.chain = "polkadot")],
  [
    "wrong sale",
    (data) => (data.props.pageProps.pageProperties.props.coretimeSale.id = 31),
  ],
  [
    "missing sale",
    (data) => (data.props.pageProps.pageProperties.props.coretimeSale = null),
  ],
])("rejects HTTP 200 with %s", async (_, change) => {
  const data = documentData();
  change(data);
  await expect(
    checkRoute(target, salePath, async () => html(data)),
  ).rejects.toThrow();
});

it("rejects an HTML error page without Next data", async () => {
  await expect(
    checkRoute(target, "/people", async () => new Response("Bad gateway")),
  ).rejects.toThrow(/__NEXT_DATA__/);
});
