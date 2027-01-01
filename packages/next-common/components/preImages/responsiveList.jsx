import { memo } from "react";
import { useWindowWidthContext } from "next-common/context/windowSize";
import { MD_SIZE } from "next-common/utils/responsive";

// Keep the virtual list mounted across resizes within the same breakpoint.
const ActiveList = memo(function ActiveList({
  List,
  data,
  loading,
  noDataText,
}) {
  return <List data={data} loading={loading} noDataText={noDataText} />;
});

export default function ResponsiveList({
  desktop,
  mobile,
  data,
  loading,
  searching,
  filtered,
}) {
  const width = useWindowWidthContext();
  // The server and the first hydration render do not know the viewport yet.
  if (width == null) return null;

  return (
    <ActiveList
      List={width < MD_SIZE ? mobile : desktop}
      noDataText={
        searching
          ? "No results found"
          : filtered
          ? "No preimages match your filters"
          : "No preimages found"
      }
      data={data}
      loading={loading}
    />
  );
}
