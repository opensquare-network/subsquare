import { memo } from "react";
import TrackCategoryItem from "./trackCategoryItem";

function FlattenedTrackItems({ items }) {
  return (
    <div className="w-full grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
      {items.map((item) => (
        <div key={item.id} className="text12Medium text-textSecondary py-1.5">
          <TrackCategoryItem item={item} />
        </div>
      ))}
    </div>
  );
}

export default memo(FlattenedTrackItems);
