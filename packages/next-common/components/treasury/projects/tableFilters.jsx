import SearchBox from "next-common/components/searchBox";
import Select from "next-common/components/select";
import { useMemo } from "react";
import { TABLE_VIEW_LABELS } from "./const";

export default function TreasuryProjectsTableFilters({
  projects,
  category,
  onCategoryChange,
  name,
  onNameChange,
}) {
  const categoryOptions = useMemo(() => {
    const categories = [...new Set(projects.map(({ category }) => category))];

    return [
      { value: "", label: "All Categories" },
      ...categories
        .map((value) => ({
          value,
          label: TABLE_VIEW_LABELS[value] ?? value,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [projects]);

  return (
    <div className="mb-4 flex items-center gap-4 max-sm:flex-col max-sm:items-stretch">
      <Select
        small
        className="w-[180px] text12Medium max-sm:w-full"
        options={categoryOptions}
        value={category}
        onChange={({ value }) => onCategoryChange(value)}
      />
      <div className="w-[240px] max-sm:w-full">
        <SearchBox
          value={name}
          setValue={onNameChange}
          isDebounce
          debounceDelay={500}
          placeholder="Search project name"
        />
      </div>
    </div>
  );
}
