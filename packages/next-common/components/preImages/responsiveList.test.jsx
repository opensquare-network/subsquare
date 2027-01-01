import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ResponsiveList from "./responsiveList";
import { useWindowWidthContext } from "next-common/context/windowSize";

vi.mock("next-common/context/windowSize", () => ({
  useWindowWidthContext: vi.fn(),
}));
vi.mock("next-common/utils/responsive", () => ({ MD_SIZE: 1024 }));

it.each([390, 1440])(
  "distinguishes search, deposit filters and an empty preimage list at width %i",
  (width) => {
    useWindowWidthContext.mockReturnValue(width);
    const List = ({ noDataText }) => noDataText;
    const render = (props) =>
      renderToStaticMarkup(
        <ResponsiveList desktop={List} mobile={List} {...props} />,
      );
    expect(render()).toBe("No preimages found");
    expect(render({ filtered: true })).toBe("No preimages match your filters");
    expect(render({ searching: true, filtered: true })).toBe(
      "No results found",
    );
  },
);
