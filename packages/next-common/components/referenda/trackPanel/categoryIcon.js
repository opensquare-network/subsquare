import { memo } from "react";

function CategoryIcon({ icon }) {
  return <p className="ml-2 mt-3">{icon}</p>;
}

export default memo(CategoryIcon);
