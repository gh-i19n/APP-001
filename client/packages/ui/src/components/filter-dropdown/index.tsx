import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../primitives/select";

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterDropdownProperties {
  value: string;
  onValueChange: (value: string) => void;
  options?: FilterOption[];
  placeholder?: string;
  width?: string;
  disabled?: boolean;
}

export const FilterDropdown = ({
  value,
  onValueChange,
  options,
  placeholder = "Filter",
  width = "w-28",
  disabled = false,
}: FilterDropdownProperties) => {
  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger className={width}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options?.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
