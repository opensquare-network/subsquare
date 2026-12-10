import TrackCategoryItem from "./trackCategoryItem";
import { startCase } from "lodash-es";
import { memo } from "react";
import CategoryIcon from "./categoryIcon";

function NormalCategoryItems({ category, icon, items }) {
  return (
    <div>
      <CategoryIcon icon={icon} />
      <p className="text14Bold text-textPrimary p-2">{startCase(category)}</p>
      <ul className="mb-3">
        {items.map((item) => (
          <li key={item.id} className="text12Medium text-textSecondary py-1.5">
            <TrackCategoryItem item={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default memo(NormalCategoryItems);
