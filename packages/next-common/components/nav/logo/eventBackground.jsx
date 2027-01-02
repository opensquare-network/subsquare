import { useId } from "react";
import { useNavCollapsed } from "next-common/context/nav";
import { cn } from "next-common/utils";
import { useNavLogoEventBackgroundSrc } from "next-common/hooks/nav/useNavLogoEventBackgroundSrc";

function NewYearBackground({ light, dark, year }) {
  const maskId = useId();

  // Cut the year out of the artwork so the nav color or gradient shows through.
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full pointer-events-none"
      viewBox="0 0 600 144"
      preserveAspectRatio="xMinYMin slice"
    >
      <mask id={maskId}>
        <rect width="600" height="144" fill="white" />
        <text
          x="129"
          y="126"
          transform="rotate(-3 206 104)"
          textLength="154"
          lengthAdjust="spacingAndGlyphs"
          fontFamily="Arial Rounded MT Bold, Arial, sans-serif"
          fontSize="64"
          fontWeight="bold"
          stroke="black"
          strokeWidth="3"
          strokeLinejoin="round"
        >
          {year}
        </text>
      </mask>
      <g mask={`url(#${maskId})`}>
        <image href={light} width="600" height="144" className="dark:hidden" />
        <image
          href={dark}
          width="600"
          height="144"
          className="hidden dark:block"
        />
      </g>
    </svg>
  );
}

export default function ChainLogoEventBackground() {
  const [navCollapsed] = useNavCollapsed();
  const eventBackgroundSrc = useNavLogoEventBackgroundSrc();

  if (!eventBackgroundSrc || navCollapsed) {
    return null;
  }

  if (eventBackgroundSrc.year) {
    return <NewYearBackground {...eventBackgroundSrc} />;
  }

  return (
    <div
      className={cn(
        "absolute inset-0",
        "bg-no-repeat bg-cover",
        "[background-image:var(--event-light-background)]",
        "dark:[background-image:var(--event-dark-background)]",
      )}
      style={{
        "--event-light-background": `url('${eventBackgroundSrc.light}')`,
        "--event-dark-background": `url('${eventBackgroundSrc.dark}')`,
      }}
    />
  );
}
