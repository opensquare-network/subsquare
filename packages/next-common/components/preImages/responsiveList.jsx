import { memo } from "react";
import { useWindowWidthContext } from "next-common/context/windowSize";
import { MD_SIZE } from "next-common/utils/responsive";

// Keep the virtual list mounted across resizes within the same breakpoint.
const ActiveList = memo(function ActiveList({ List, data, loading }) {
  return <List data={data} loading={loading} />;
});

export default function ResponsiveList({ desktop, mobile, data, loading }) {
  const width = useWindowWidthContext();
  // The server and the first hydration render do not know the viewport yet.
  if (width == null) return null;

  return (
    <ActiveList
      List={width < MD_SIZE ? mobile : desktop}
      data={data}
      loading={loading}
    />
  );
}
