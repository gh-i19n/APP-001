export type FieldType =
  | "text"
  | "textarea"
  | "select"
  | "combobox"
  | "number"
  | "password"
  | "email"
  | "date"
  | "tel";

export interface Option {
  value: string;
  label: string;
  description?: string;
  keywords?: readonly string[];
}
