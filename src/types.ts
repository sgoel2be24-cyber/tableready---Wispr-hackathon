export const FIELDS = [
  "date",
  "quantity",
  "price",
  "country",
  "invoice",
] as const;
export type Field = (typeof FIELDS)[number];
export const LABELS: Record<Field, string> = {
  date: "Date",
  quantity: "Quantity",
  price: "Unit price",
  country: "Country",
  invoice: "Invoice number",
};
export type Mapping = Record<Field, number | null>;
export interface Conventions {
  currency: string;
  dateOrder: "" | "dmy" | "mdy" | "ymd";
  numbers: "" | "dot" | "comma";
  confirmed: boolean;
}
export interface Dataset {
  name: string;
  hash: string;
  bytes: number;
  headers: string[];
  rows: string[][];
  attribution?: string;
  loadedAt: string;
}
export interface Edit {
  record: number;
  column: number;
  before: string;
  after: string;
}
export type Decision =
  | {
      id: string;
      at: string;
      kind: "edit";
      label: string;
      reason: string;
      edits: Edit[];
    }
  | {
      id: string;
      at: string;
      kind: "exclude";
      label: string;
      reason: string;
      records: number[];
    }
  | {
      id: string;
      at: string;
      kind: "acknowledge";
      label: string;
      reason: string;
      issues: string[];
    };
export type IssueKind =
  | "missing"
  | "invalid"
  | "format"
  | "duplicate"
  | "negative-price"
  | "cancellation"
  | "country-variant";
export interface Issue {
  id: string;
  record: number;
  field?: Field;
  column?: number;
  kind: IssueKind;
  severity: "blocking" | "warning";
  before: string;
  proposed?: string;
  message: string;
  related?: number[];
  reviewed: boolean;
}
export interface CountryTotal {
  country: string;
  records: number;
  total: string;
}
export interface Summary {
  included: number;
  excluded: number;
  unresolved: number;
  calculable: number;
  returnCount: number;
  returnValue: string;
  total: string;
  countries: CountryTotal[];
  startDate: string;
  endDate: string;
}
export interface Analysis {
  issues: Issue[];
  summary: Summary;
  original: Summary;
  blockingRecords: number;
  warningRecords: number;
  ready: boolean;
  scanMs: number;
}
export interface Snapshot {
  dataset: Omit<Dataset, "rows">;
  mapping: Mapping;
  conventions: Conventions;
  analysis: Analysis;
  decisions: Decision[];
  canUndo: boolean;
}
export interface RowView {
  record: number;
  values: string[];
  original: string[];
  excluded: boolean;
  reason?: string;
}
export interface ReviewRequest {
  mapping: Mapping;
  conventions: Conventions;
}
export type Action =
  | { kind: "normalise"; issueIds: string[] }
  | {
      kind: "manual";
      edits: { record: number; column: number; after: string }[];
      reason: string;
    }
  | { kind: "exclude"; records: number[]; reason: string }
  | { kind: "acknowledge"; issueIds: string[]; reason: string };
