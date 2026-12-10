import { memo } from "react";
import { cn } from "next-common/utils";
import AccordionCard from "next-common/components/styled/containers/accordionCard";
import FlattenedTrackItems from "./flattenedTrackItems";
import NormalCategoryItems from "./normalCategoryItems";
import TrackPanelTitle from "./trackPanelTitle";

const normalLayoutClassName =
  "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-x-2";

function TrackPanel({
  categories,
  categoryIconMap = {},
  className = "",
  isFlattened = false,
}) {
  return (
    <div className={cn(className)}>
      <AccordionCard
        title={<TrackPanelTitle />}
        defaultOpen={false}
        className="px-4"
      >
        <div className={isFlattened ? "flex" : normalLayoutClassName}>
          {categories.map(({ category, items }) =>
            isFlattened ? (
              <FlattenedTrackItems key={category} items={items} />
            ) : (
              <NormalCategoryItems
                key={category}
                category={category}
                icon={categoryIconMap[category]}
                items={items}
              />
            ),
          )}
        </div>
      </AccordionCard>
    </div>
  );
}

export default memo(TrackPanel);
