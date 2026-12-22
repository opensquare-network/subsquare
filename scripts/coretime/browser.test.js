import { expect, it, vi } from "vitest";
import { checkPage } from "./browser.mjs";

const target = { origin: "http://localhost", chain: "kusama", build: "b" };

function peoplePage(onReady) {
  const listeners = {};
  const heading = {
    filter: () => heading,
    first: () => heading,
    waitFor: vi.fn(),
  };
  return {
    on: (event, handler) => (listeners[event] = handler),
    setDefaultTimeout: vi.fn(),
    goto: async () => ({ status: () => 200 }),
    url: () => target.origin + "/people",
    waitForFunction: () => onReady(listeners),
    evaluate: async () => ({
      page: "/people",
      buildId: target.build,
      props: { pageProps: { chain: target.chain } },
    }),
    getByText: () => heading,
    locator: () => ({ innerText: async () => "No wallet connected" }),
  };
}

it.each([
  "Minified React error #425",
  "Hydration failed",
  "Text content did not match",
])("rejects a recovered page after %s", async (error) => {
  const page = peoplePage(({ console }) =>
    console({ type: () => "error", text: () => error }),
  );
  await expect(checkPage(page, target, "/people")).rejects.toThrow(error);
});

it("rejects an uncaught page exception", async () => {
  const page = peoplePage(({ pageerror }) =>
    pageerror(new Error("Missing reducer")),
  );
  await expect(checkPage(page, target, "/people")).rejects.toThrow(
    "Missing reducer",
  );
});

it.each(["/coretime", "/coretime/sales"])(
  "checks the empty state on %s",
  async (path) => {
    const page = peoplePage(() => {});
    page.url = () => target.origin + path;
    page.evaluate = async () => ({
      page: path,
      buildId: target.build,
      props: {
        pageProps: {
          chain: target.chain,
          pageProperties: { props: { coretimeSale: null } },
        },
      },
    });
    const find = vi.spyOn(page, "getByText");
    await checkPage(page, target, path);
    expect(find).toHaveBeenCalledWith("No active sale", { exact: true });
    if (path === "/coretime/sales") {
      expect(find).toHaveBeenCalledWith("History", { exact: true });
    }
  },
);
