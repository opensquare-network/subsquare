// @vitest-environment jsdom
import { env } from "node:process";
import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useChainSettings } from "next-common/context/chain";
import { useNavCollapsed } from "next-common/context/nav";
import { STATICS_CDN_URL } from "next-common/utils/consts/statics";
import ChainLogoEventBackground from "./eventBackground";

vi.mock("next-common/context/chain", () => ({ useChainSettings: vi.fn() }));
vi.mock("next-common/context/nav", () => ({ useNavCollapsed: vi.fn() }));
vi.mock("next-common/utils", () => import("next-common/utils/clsx"));

const originalZone = env.TZ;
let container, root;

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  useChainSettings.mockReturnValue({ navPreferDark: false });
  useNavCollapsed.mockReturnValue([false]);
  container = document.createElement("div");
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (originalZone === undefined) delete env.TZ;
  else env.TZ = originalZone;
});

function expectBackground(element, event, light = "light", extension = "png") {
  if (!event) {
    expect(element).toBeNull();
    return;
  }

  if (event === "new-year") {
    expect(element.querySelector("mask text").textContent).toBe(
      String(new Date().getFullYear()),
    );
    const images = element.querySelectorAll("image");
    expect(images[0].getAttribute("href")).toContain(
      `/new-year/${light}-light.png`,
    );
    expect(images[1].getAttribute("href")).toContain("/new-year/dark.png");
    return;
  }

  const base = `${STATICS_CDN_URL}/public/project-menu-bg-${event}`;
  expect(element.style.getPropertyValue("--event-light-background")).toBe(
    `url('${base}-${light}-light.${extension}')`,
  );
  expect(element.style.getPropertyValue("--event-dark-background")).toBe(
    `url('${base}-dark.${extension}')`,
  );
}

it.each([
  ["2026-12-22T16:00Z", "Asia/Shanghai", "christmas"],
  ["2026-12-23T00:01Z", "America/New_York", null],
  ["2026-12-31T16:00Z", "Asia/Shanghai", "new-year"],
])(
  "hydrates UTC markup at %s before showing the date in %s",
  async (time, zone, event) => {
    env.TZ = "UTC";
    vi.setSystemTime(new Date(time));
    const logo = (
      <div>
        <ChainLogoEventBackground />
      </div>
    );
    container.innerHTML = renderToString(logo);
    const serverLogo = container.firstChild;
    env.TZ = zone;
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, logo, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.firstChild).toBe(serverLogo);
    expectBackground(serverLogo.firstChild, event);
  },
);

it.each([
  ["2026-12-22", null],
  ["2026-12-23", "christmas"],
  ["2026-12-31", "christmas"],
  ["2027-01-01", "new-year"],
  ["2027-01-03", "new-year"],
  ["2027-01-04", null],
  ["2026-02-15", null],
  ["2026-02-16", "chinese-new-year"],
  ["2026-02-19", "chinese-new-year"],
  ["2026-02-20", null],
])("uses the local event on %s for client navigation", (date, event) => {
  vi.setSystemTime(new Date(`${date}T12:00:00`));
  root = createRoot(container);
  act(() => root.render(<ChainLogoEventBackground />));
  expectBackground(container.firstChild, event);
  if (event)
    expect(container.firstChild.classList.contains("hidden")).toBe(false);
});

it("updates the year at local midnight without remounting the nav", () => {
  vi.setSystemTime(new Date("2029-12-31T23:59:59"));
  useChainSettings.mockReturnValue({ navPreferDark: true });
  root = createRoot(container);
  act(() => root.render(<ChainLogoEventBackground />));
  expectBackground(container.firstChild, "christmas", "dark");

  act(() => vi.advanceTimersByTime(1000));
  expectBackground(container.firstChild, "new-year", "dark");
  expect(container.querySelector("text").textContent).toBe("2030");

  act(() => vi.advanceTimersByTime(3 * 24 * 60 * 60 * 1000));
  expect(container.firstChild).toBeNull();
});

it("keeps dark-preferred artwork on other holidays", () => {
  vi.setSystemTime(new Date("2026-06-21T12:00:00"));
  useChainSettings.mockReturnValue({ navPreferDark: true });
  root = createRoot(container);
  act(() => root.render(<ChainLogoEventBackground />));
  expectBackground(container.firstChild, "fathers-day", "dark", "webp");
});

it("hides the new year artwork when the nav is collapsed", () => {
  vi.setSystemTime(new Date("2028-01-01T12:00:00"));
  useNavCollapsed.mockReturnValue([true]);
  root = createRoot(container);
  act(() => root.render(<ChainLogoEventBackground />));
  expect(container.firstChild).toBeNull();
});
