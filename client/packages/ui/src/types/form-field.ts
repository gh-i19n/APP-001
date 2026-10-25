export type FieldType =
  | "text"
  | "textarea"
  | "select"
  | "number"
  | "password"
  | "email"
  | "date"
  | "tel";

export interface Option {
  value: string;
  label: string;
}
