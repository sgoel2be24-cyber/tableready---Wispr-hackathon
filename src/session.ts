import {
  analyse,
  derive,
  inferMapping,
  makeDecision,
  parseDataset,
} from "./engine";
import { buildBundle } from "./export";
import type {
  Dataset,
  Mapping,
  Conventions,
  Decision,
  Action,
  Snapshot,
  RowView,
} from "./types";
export class Session {
  dataset: Dataset | null = null;
  mapping: Mapping = {
    date: null,
    quantity: null,
    price: null,
    country: null,
    invoice: null,
  };
  conventions: Conventions = {
    currency: "GBP",
    dateOrder: "",
    numbers: "",
    confirmed: false,
  };
  decisions: Decision[] = [];
  async load(bytes: ArrayBuffer, name: string, attribution?: string) {
    const dataset = await parseDataset(bytes, name, attribution);
    this.dataset = dataset;
    this.mapping = inferMapping(dataset.headers);
    this.decisions = [];
    this.conventions = {
      currency: "GBP",
      dateOrder: "",
      numbers: "",
      confirmed: false,
    };
    const { rows: _, ...metadata } = dataset;
    return { dataset: metadata, mapping: this.mapping };
  }
  snapshot(): Snapshot {
    if (!this.dataset) throw new Error("Open a CSV first.");
    const { rows: _, ...dataset } = this.dataset;
    return {
      dataset,
      mapping: this.mapping,
      conventions: this.conventions,
      analysis: analyse(
        this.dataset,
        this.mapping,
        this.conventions,
        this.decisions,
      ),
      decisions: this.decisions,
      canUndo: !!this.decisions.length,
    };
  }
  configure(mapping: Mapping, conventions: Conventions) {
    if (!this.dataset) throw new Error("Open a CSV first.");
    // Validate before committing configuration. Existing review decisions are
    // intentionally reset only through the explicit start-new-review UI action.
    analyse(this.dataset, mapping, conventions, []);
    this.mapping = mapping;
    this.conventions = conventions;
    this.decisions = [];
    return this.snapshot();
  }
  act(action: Action) {
    if (!this.dataset) throw new Error("Open a CSV first.");
    this.decisions = [
      ...this.decisions,
      makeDecision(
        this.dataset,
        this.mapping,
        this.conventions,
        this.decisions,
        action,
      ),
    ];
    return this.snapshot();
  }
  undo() {
    this.decisions = this.decisions.slice(0, -1);
    return this.snapshot();
  }
  page(
    records: number[] | null,
    page: number,
    excludedOnly = false,
  ): { rows: RowView[]; total: number } {
    if (!this.dataset) throw new Error("Open a CSV first.");
    const wanted = records ? new Set(records) : null;
    const all = derive(this.dataset, this.decisions).filter(
      (r) => (!wanted || wanted.has(r.record)) && (!excludedOnly || r.excluded),
    );
    return { rows: all.slice(page * 20, page * 20 + 20), total: all.length };
  }
  export(notes: string) {
    if (!this.dataset) throw new Error("Open a CSV first.");
    return buildBundle(
      this.dataset,
      this.mapping,
      this.conventions,
      this.decisions,
      notes,
    );
  }
}
