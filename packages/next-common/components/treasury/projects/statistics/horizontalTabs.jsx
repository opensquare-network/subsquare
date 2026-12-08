import TabsList from "next-common/components/tabs/list";
import { useMemo, useState } from "react";
import { getReservedHorizontalBarChartHeight } from "../model/horizontalBarChart";
import HorizontalTabLabel from "./horizontalTabLabel";
import HorizontalTabsContent from "./horizontalTabsContent";

export default function HorizontalTabs({ categories = [] }) {
  const [selectedTabValue, setSelectedTabValue] = useState(
    categories[0]?.category,
  );
  const activeTabValue = categories.some(
    ({ category }) => category === selectedTabValue,
  )
    ? selectedTabValue
    : categories[0]?.category;

  const tabs = useMemo(
    () =>
      categories.map((category) => ({
        value: category.category,
        label: ({ active }) => (
          <HorizontalTabLabel
            category={category}
            categories={categories}
            isActive={active}
          />
        ),
      })),
    [categories],
  );

  const activeCategory = useMemo(
    () => categories.find((category) => category.category === activeTabValue),
    [categories, activeTabValue],
  );
  const reservedChartHeight = useMemo(
    () => getReservedHorizontalBarChartHeight(categories),
    [categories],
  );

  return (
    <div className="flex flex-col gap-y-6">
      <TabsList
        className="mx-6"
        activeTabValue={activeTabValue}
        onTabClick={(tab) => {
          setSelectedTabValue(tab.value);
        }}
        tabs={tabs}
      />
      {activeCategory && (
        <HorizontalTabsContent
          key={activeCategory.category}
          category={activeCategory}
          reservedChartHeight={reservedChartHeight}
        />
      )}
    </div>
  );
}
