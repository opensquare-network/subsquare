import SearchBox from "next-common/components/searchBox";
import Select from "next-common/components/select";

export default function BeneficiariesFilters({
  showTagFilter,
  tag,
  tagOptions,
  onTagChange,
  search,
  onSearchChange,
  disabled,
}) {
  return (
    <div className="flex items-center gap-4 max-sm:w-full max-sm:flex-col max-sm:items-stretch">
      {showTagFilter && (
        <Select
          small
          className="w-[180px] text12Medium max-sm:w-full"
          options={tagOptions}
          value={tag}
          onChange={({ value }) => onTagChange(value)}
          disabled={disabled}
        />
      )}
      <div className="w-[280px] max-sm:w-full">
        <SearchBox
          value={search}
          setValue={onSearchChange}
          placeholder="Search address or identity"
          disabled={disabled}
        />
      </div>
    </div>
  );
}
