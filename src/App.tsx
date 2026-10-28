import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe2,
  Leaf,
  LockKeyhole,
  Mic,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Table2,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";
import Decimal from "decimal.js";
import { WorkerClient } from "./client";
import { readLocalCsv } from "./file-read";
import { ATTRIBUTION, LIMITS } from "./engine";
import {
  FIELDS,
  LABELS,
  type Mapping,
  type Conventions,
  type Snapshot,
  type Issue,
  type Action,
  type RowView,
} from "./types";

type Stage = "open" | "setup" | "review" | "export";
const initialConventions: Conventions = {
  currency: "GBP",
  dateOrder: "",
  numbers: "",
  confirmed: false,
};
const num = (n: number) => n.toLocaleString("en-GB");
const money = (value: string) => {
  const [whole, part] = new Decimal(value).toFixed(2).split(".");
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${part}`;
};
const GROUPS = [
  {
    id: "format",
    label: "Formatting",
    description: "Review exact changes to whitespace, numbers and dates.",
    icon: Sparkles,
  },
  {
    id: "critical",
    label: "Missing or invalid values",
    description:
      "Verify these values against the source, or explicitly exclude the affected records.",
    icon: TriangleAlert,
  },
  {
    id: "duplicate",
    label: "Duplicate candidates",
    description:
      "Identical rows can be legitimate repeat lines. Keep and acknowledge them, or select specific records to exclude.",
    icon: Table2,
  },
  {
    id: "warnings",
    label: "Values to confirm",
    description:
      "Check negative prices, cancellation signs and country labels before accepting the calculation.",
    icon: CircleHelp,
  },
];
const inGroup = (issue: Issue, group: string) =>
  group === "critical"
    ? ["missing", "invalid"].includes(issue.kind)
    : group === "warnings"
      ? ["negative-price", "cancellation", "country-variant"].includes(
          issue.kind,
        )
      : issue.kind === group;
function download(bytes: Uint8Array, filename: string) {
  const url = URL.createObjectURL(
    new Blob([bytes as BlobPart], { type: "application/zip" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const client = useRef<WorkerClient | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const openingOperation = useRef(0);
  const openingController = useRef<AbortController | null>(null);
  const [openingFile, setOpeningFile] = useState<string | null>(null);
  const [slowRead, setSlowRead] = useState(false);
  const [stage, setStage] = useState<Stage>("open");
  const [loaded, setLoaded] = useState<Pick<
    Snapshot,
    "dataset" | "mapping"
  > | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [mapping, setMapping] = useState<Mapping>({
    date: null,
    quantity: null,
    price: null,
    country: null,
    invoice: null,
  });
  const [conventions, setConventions] =
    useState<Conventions>(initialConventions);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false),
    [help, setHelp] = useState(false);
  const [group, setGroup] = useState("format"),
    [reviewed, setReviewed] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0),
    [rows, setRows] = useState<RowView[]>([]),
    [rowTotal, setRowTotal] = useState(0);
  const [recordTab, setRecordTab] = useState(false),
    [excludedOnly, setExcludedOnly] = useState(false);
  const [recordSelection, setRecordSelection] = useState<Set<number>>(
    new Set(),
  );
  const [reason, setReason] = useState(""),
    [editing, setEditing] = useState<Issue | null>(null),
    [editValue, setEditValue] = useState("");
  const [exported, setExported] = useState(false),
    [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    client.current = new WorkerClient();
    return () => {
      openingOperation.current++;
      openingController.current?.abort();
      client.current?.destroy();
    };
  }, []);
  useEffect(() => {
    const dirty = !!loaded && !exported;
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [loaded, exported]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 4500);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage]);
  const analysis = snapshot?.analysis;
  const pending = analysis?.issues.filter((i) => !i.reviewed) ?? [];
  const visibleIssues = (analysis?.issues ?? []).filter(
    (i) => inGroup(i, group) && (reviewed || !i.reviewed),
  );
  const pageIssues = visibleIssues.slice(page * 20, page * 20 + 20);
  const visibleKey = pageIssues.map((i) => i.record).join(",");
  useEffect(() => {
    if (!loaded || !client.current) return;
    let cancelled = false;
    const records =
      stage === "setup"
        ? null
        : recordTab
          ? null
          : pageIssues.map((i) => i.record);
    client.current
      .call<{ rows: RowView[]; total: number }>(
        "page",
        records,
        stage === "setup" || !recordTab ? 0 : page,
        excludedOnly && recordTab,
      )
      .then((result) => {
        if (!cancelled) {
          setRows(result.rows);
          setRowTotal(result.total);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
    // visibleKey describes which source records need previewing.
  }, [loaded, snapshot, stage, page, recordTab, excludedOnly, visibleKey]);

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function openDataset(
    name: string,
    read: (signal: AbortSignal) => Promise<ArrayBuffer>,
    sample: boolean,
    size?: number,
  ) {
    const operation = ++openingOperation.current;
    const controller = new AbortController();
    openingController.current = controller;
    setBusy(true);
    setError("");
    setOpeningFile(name);
    setSlowRead(false);
    const timer = setTimeout(() => {
      if (operation === openingOperation.current) setSlowRead(true);
    }, 5000);
    try {
      if (!name.toLowerCase().endsWith(".csv"))
        throw new Error(
          "Choose a .csv file. For a workbook, save it as CSV UTF-8 first.",
        );
      if (size !== undefined && size > LIMITS.bytes)
        throw new Error(
          "This file exceeds 10 MB. Export a smaller CSV and try again.",
        );
      const bytes = await read(controller.signal);
      if (operation !== openingOperation.current) return;
      const result = await client.current!.call<
        Pick<Snapshot, "dataset" | "mapping">
      >("load", bytes, name, sample ? ATTRIBUTION : undefined);
      if (operation !== openingOperation.current) return;
      setLoaded(result);
      setMapping(result.mapping);
      setSnapshot(null);
      setExported(false);
      setPage(0);
      setRows([]);
      setConventions(
        sample
          ? {
              currency: "GBP",
              dateOrder: "dmy",
              numbers: "dot",
              confirmed: false,
            }
          : initialConventions,
      );
      setStage("setup");
    } catch (error) {
      if (
        operation === openingOperation.current &&
        !(error instanceof DOMException && error.name === "AbortError")
      )
        setError(
          error instanceof Error
            ? error.message
            : "The file could not be opened.",
        );
    } finally {
      clearTimeout(timer);
      if (operation === openingOperation.current) {
        setBusy(false);
        setOpeningFile(null);
        setSlowRead(false);
        openingController.current = null;
        if (fileInput.current) fileInput.current.value = "";
      }
    }
  }
  async function loadFile(file: File) {
    await openDataset(
      file.name,
      (signal) => readLocalCsv(file, signal),
      false,
      file.size,
    );
  }
  async function loadExample() {
    await openDataset(
      "online-retail-demo.csv",
      async (signal) => {
        const response = await fetch("/fixtures/online-retail-demo.csv", {
          signal,
        });
        if (!response.ok)
          throw new Error("The example could not be loaded. Please try again.");
        return response.arrayBuffer();
      },
      true,
    );
  }
  async function startReview() {
    await run(async () => {
      const result = await client.current!.call<Snapshot>(
        "configure",
        mapping,
        conventions,
      );
      setSnapshot(result);
      setStage("review");
      setGroup(
        GROUPS.find((g) =>
          result.analysis.issues.some((i) => !i.reviewed && inGroup(i, g.id)),
        )?.id ?? "format",
      );
      setPage(0);
      setSelected(new Set());
    });
  }
  async function act(action: Action) {
    await run(async () => {
      const result = await client.current!.call<Snapshot>("act", action);
      setSnapshot(result);
      setSelected(new Set());
      setRecordSelection(new Set());
      setReason("");
      setEditing(null);
      setPage(0);
      setExported(false);
      setNotice(result.decisions.at(-1)?.label ?? "Review updated");
    });
  }
  async function undo() {
    await run(async () => {
      const result = await client.current!.call<Snapshot>("undo");
      setSnapshot(result);
      setExported(false);
      setSelected(new Set());
      setRecordSelection(new Set());
      setPage(0);
      setNotice("Last decision undone. Checks and totals restored.");
    });
  }
  async function exportBundle() {
    await run(async () => {
      const bytes = await client.current!.call<Uint8Array>("export", notes);
      download(
        bytes,
        `${loaded?.dataset.name.replace(/\.csv$/i, "")}-tableready.zip`,
      );
      setExported(true);
      setNotice("Your evidence bundle has been downloaded.");
    });
  }
  function reset() {
    openingOperation.current++;
    openingController.current?.abort();
    openingController.current = null;
    setOpeningFile(null);
    setSlowRead(false);
    setBusy(false);
    client.current?.destroy();
    client.current = new WorkerClient();
    setStage("open");
    setLoaded(null);
    setSnapshot(null);
    setNotes("");
    setExported(false);
    setConfirmReset(false);
    setSelected(new Set());
    setRecordSelection(new Set());
    setError("");
    setRows([]);
    setRecordTab(false);
    setReviewed(false);
    setExcludedOnly(false);
    setReason("");
  }
  function cancelOpening() {
    reset();
    setNotice("File opening cancelled. Choose a local CSV or try the example.");
  }
  function verifyResult() {
    if (snapshot?.analysis.ready) setStage("export");
  }
  function editMappedValue(row: RowView, column: number) {
    const field = FIELDS.find((f) => mapping[f] === column)!;
    setEditing({
      id: "",
      record: row.record,
      column,
      field,
      before: row.values[column],
      kind: "invalid",
      severity: "blocking",
      message: "Manual verified edit",
      reviewed: false,
    });
    setEditValue(row.values[column]);
    setReason("");
  }
  function switchGroup(id: string) {
    setGroup(id);
    setPage(0);
    setSelected(new Set());
    setReason("");
    setRecordTab(false);
  }
  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }
  const selectedIssues = visibleIssues.filter((i) => selected.has(i.id));
  const selectedRecords = [...new Set(selectedIssues.map((i) => i.record))];
  const ready = analysis?.ready;
  const missingMappings = FIELDS.filter(
    (f) => f !== "invoice" && mapping[f] === null,
  );
  const chosenColumns = Object.values(mapping).filter((col) => col !== null);
  const conflictingMappings =
    new Set(chosenColumns).size !== chosenColumns.length;
  const mappingReady = missingMappings.length === 0 && !conflictingMappings;
  const conventionsReady =
    !!conventions.dateOrder &&
    !!conventions.numbers &&
    /^[A-Z]{3}$/.test(conventions.currency);
  const step =
    stage === "open" || stage === "setup" ? 0 : stage === "review" ? 1 : 2;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          href="#"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            if (loaded) setConfirmReset(true);
          }}
          aria-label="TableReady home"
        >
          <span className="brand-mark">
            <Table2 size={21} />
          </span>
          TableReady<span className="brand-dot">.</span>
        </a>
        <div className="workspace-label">YOUR WORKFLOW</div>
        <nav className="steps" aria-label="Workflow">
          {["Open your file", "Review & resolve", "Verify & export"].map(
            (label, i) => (
              <button
                key={label}
                className={`step ${step === i ? "active" : ""} ${step > i ? "complete" : ""}`}
                disabled={busy || i > step || (i === 2 && !ready)}
                onClick={() =>
                  i === 0
                    ? loaded
                      ? setConfirmReset(true)
                      : setStage("open")
                    : i === 1
                      ? setStage("review")
                      : verifyResult()
                }
              >
                <span className="step-number">
                  {step > i ? <Check size={14} /> : `0${i + 1}`}
                </span>
                <span>
                  {label}
                  <small>
                    {
                      [
                        "CSV, up to 10 MB",
                        "Every decision is yours",
                        "Take the evidence with you",
                      ][i]
                    }
                  </small>
                </span>
                {step === i && <span className="step-dot" />}
              </button>
            ),
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-icon">
            <LockKeyhole size={18} />
          </div>
          <strong>Your data stays yours.</strong>
          <p>Files are processed in this browser. No uploads. No account.</p>
          <div className="local-status">
            <span /> Browser-only workspace
          </div>
        </div>
        <button className="help-link" onClick={() => setHelp(true)}>
          <CircleHelp size={16} /> About this calculation{" "}
          <ArrowRight size={14} />
        </button>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace</span>
            <span className="slash">/</span>
            <span>{loaded ? loaded.dataset.name : "New analysis"}</span>
          </div>
          <span className="device-badge">
            <span /> All processing on your device
          </span>
        </header>
        <main aria-busy={busy}>
          {openingFile && (
            <div className="opening-status" role="status">
              <div>
                <strong>Opening {openingFile}</strong>
                <p>
                  {slowRead
                    ? "Taking longer than usual. If the file is stored in a cloud folder, download it to this device first."
                    : "Reading and checking the file locally in your browser."}
                </p>
              </div>
              <button className="secondary" onClick={cancelOpening}>
                Cancel opening <X size={15} />
              </button>
            </div>
          )}
          <fieldset className="workflow-content" disabled={busy}>
            {error && (
              <div className="error-banner" role="alert">
                <TriangleAlert size={18} />
                <span>{error}</span>
                <button aria-label="Dismiss error" onClick={() => setError("")}>
                  <X size={17} />
                </button>
              </div>
            )}
            {stage === "open" && (
              <>
                <div className="eyebrow">
                  <span className="tiny-line" /> FROM SALES EXPORT TO SOUND
                  DECISION
                </div>
                <div className="page-intro">
                  <h1>
                    A cleaner table.
                    <br />
                    <span>A number you can trust.</span>
                  </h1>
                  <p>
                    Get your sales CSV ready for net sales by country.
                    <br />
                    See what needs attention. Approve what changes. Keep the
                    proof.
                  </p>
                </div>
                <div className="intake-grid">
                  <section
                    className={`upload-card ${dragging ? "dragging" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e: DragEvent) => {
                      e.preventDefault();
                      setDragging(false);
                      if (e.dataTransfer.files.length !== 1)
                        setError("Open one CSV at a time.");
                      else if (!busy) void loadFile(e.dataTransfer.files[0]);
                    }}
                  >
                    <div className="card-heading">
                      <span className="icon-square">
                        <Upload size={19} />
                      </span>
                      <div>
                        <h2>Start with your sales export</h2>
                        <p>A fresh workspace for one file.</p>
                      </div>
                    </div>
                    <button
                      className="dropzone"
                      disabled={busy}
                      onClick={() => fileInput.current?.click()}
                    >
                      <span className="file-stack">
                        <FileSpreadsheet size={32} />
                        <span className="csv-label">CSV</span>
                      </span>
                      <strong>
                        {busy ? "Opening your file…" : "Drop your CSV here"}
                      </strong>
                      <span>
                        or <u>browse files</u>
                      </span>
                      <small>UTF-8 CSV · Up to 10 MB · 50,000 rows</small>
                    </button>
                    <div className="required-fields">
                      <span>WHAT YOU’LL NEED</span>
                      <div>
                        {["Date", "Quantity", "Unit price", "Country"].map(
                          (f) => (
                            <span key={f}>
                              <Check size={12} />
                              {f}
                            </span>
                          ),
                        )}
                      </div>
                      <p>
                        Other columns stay intact. Invoice number is optional.
                      </p>
                    </div>
                  </section>
                  <section className="example-card">
                    <div className="sample-label">
                      <span className="pill">GUIDED EXAMPLE</span>
                      <span>~5,000 records</span>
                    </div>
                    <h2>
                      A real export.
                      <br />A few deliberate wrinkles.
                    </h2>
                    <p>
                      Try a disclosed sample from UCI Online Retail, with
                      returns, repeated rows and a few added issues to review.
                    </p>
                    <div className="mini-sheet" aria-hidden="true">
                      <div className="sheet-toolbar">
                        <span className="sheet-dot" />
                        <span>online-retail-demo.csv</span>
                        <FileSpreadsheet size={13} />
                      </div>
                      <div className="sheet-row sheet-head">
                        <span>Record</span>
                        <span>Country</span>
                        <span>Unit price</span>
                      </div>
                      <div className="sheet-row">
                        <span>06</span>
                        <span>France</span>
                        <span>2.55</span>
                      </div>
                      <div className="sheet-row highlighted">
                        <span>07</span>
                        <span>“ United Kingdom ”</span>
                        <span>
                          3.39 <span className="mini-alert">!</span>
                        </span>
                      </div>
                      <div className="sheet-row">
                        <span>08</span>
                        <span>United Kingdom</span>
                        <span>1.85</span>
                      </div>
                      <div className="sheet-floating">
                        <Sparkles size={12} /> Every correction, visible.
                      </div>
                    </div>
                    <button
                      className="primary full"
                      onClick={loadExample}
                      disabled={busy}
                    >
                      Explore the example <ArrowRight size={17} />
                    </button>
                    <small className="sample-attribution">
                      UCI Online Retail · CC BY 4.0 ·{" "}
                      <a
                        href="/fixtures/fixture-manifest.json"
                        target="_blank"
                        rel="noreferrer"
                      >
                        See sample changes ↗
                      </a>
                    </small>
                  </section>
                </div>
                <div className="section-label">
                  A SMALL WORKFLOW. A CLEAR PAPER TRAIL.
                </div>
                <div className="benefit-grid">
                  <div>
                    <span className="benefit-icon">
                      <FileCheck2 size={20} />
                    </span>
                    <h3>Check for this calculation</h3>
                    <p>
                      Find missing values, parsing problems and records that
                      need a second look.
                    </p>
                  </div>
                  <div>
                    <span className="benefit-icon">
                      <CheckCheck size={20} />
                    </span>
                    <h3>Make the call, with context</h3>
                    <p>
                      Approve exact corrections. Keep returns. Undo any review
                      decision.
                    </p>
                  </div>
                  <div>
                    <span className="benefit-icon">
                      <FolderOpen size={20} />
                    </span>
                    <h3>Export the result and the why</h3>
                    <p>
                      Take a reviewed CSV, country totals and a record of every
                      approved change.
                    </p>
                  </div>
                </div>
                <div className="quiet-note">
                  <ShieldCheck size={16} />
                  <span>
                    Ready for a calculation. Every source fact still deserves
                    your judgment.
                  </span>
                  <button onClick={() => setHelp(true)}>
                    What “ready” means <ArrowRight size={13} />
                  </button>
                </div>
              </>
            )}

            {stage === "setup" && loaded && (
              <>
                <div className="eyebrow">01 / OPEN YOUR FILE</div>
                <div className="page-intro compact">
                  <h1>
                    A little context.
                    <br />
                    <span>A reliable starting point.</span>
                  </h1>
                  <p>
                    Check the column matches and tell us how to read this
                    export.
                  </p>
                </div>
                <div className="file-banner">
                  <span className="icon-square">
                    <FileSpreadsheet size={20} />
                  </span>
                  <div>
                    <strong>{loaded.dataset.name}</strong>
                    <small>
                      {num(rowTotal)} source records ·{" "}
                      {loaded.dataset.headers.length} columns ·{" "}
                      {(loaded.dataset.bytes / 1024).toFixed(0)} KB
                    </small>
                  </div>
                  <span className="pill muted">
                    <LockKeyhole size={12} /> Opened locally
                  </span>
                </div>
                <section className="panel">
                  <div className="section-heading">
                    <div>
                      <h2>Match your columns</h2>
                      <p>
                        Recognised headers are suggested. Confirm each match
                        before scanning.
                      </p>
                    </div>
                    <span className="overline">01</span>
                  </div>
                  <div className="mapping-grid">
                    {FIELDS.map((f) => (
                      <label key={f}>
                        {LABELS[f]}{" "}
                        <span className="field-optional">
                          {f === "invoice" ? "optional" : "*"}
                        </span>
                        <div className="select-wrap">
                          <select
                            aria-label={`${LABELS[f]} column`}
                            value={mapping[f] ?? ""}
                            onChange={(e) => {
                              setMapping({
                                ...mapping,
                                [f]:
                                  e.target.value === ""
                                    ? null
                                    : Number(e.target.value),
                              });
                              setConventions((current) => ({
                                ...current,
                                confirmed: false,
                              }));
                            }}
                          >
                            <option value="">
                              {f === "invoice"
                                ? "Not mapped"
                                : "Choose a column"}
                            </option>
                            {loaded.dataset.headers.map((h, i) => (
                              <option value={i} key={i}>
                                {h}
                              </option>
                            ))}
                          </select>
                          <ChevronDown size={14} />
                        </div>
                      </label>
                    ))}
                  </div>
                  {!mappingReady && (
                    <div className="mapping-guidance" role="status">
                      <TriangleAlert size={16} />
                      <div>
                        {missingMappings.length > 0 ? (
                          <>
                            <strong>
                              Required sales fields need a column match:{" "}
                              {missingMappings.map((f) => LABELS[f]).join(", ")}
                              .
                            </strong>
                            <p>
                              If this file does not contain these values, choose
                              a sales export. Other datasets cannot support net
                              sales by country.
                            </p>
                          </>
                        ) : (
                          <>
                            <strong>
                              Each mapped field needs a different source column.
                            </strong>
                            <p>
                              Choose unique columns before confirming the report
                              setup.
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                  <p className="fine-print">
                    Identifiers stay as text, including leading zeros. Missing
                    customer IDs do not block this report.
                  </p>
                </section>
                <section className="panel">
                  <div className="section-heading">
                    <div>
                      <h2>Confirm how to read the file</h2>
                      <p>
                        We never choose between ambiguous dates or numbers for
                        you.
                      </p>
                    </div>
                    <span className="overline">02</span>
                  </div>
                  <div className="convention-grid">
                    <label>
                      Single currency
                      <input
                        aria-label="Currency"
                        maxLength={3}
                        value={conventions.currency}
                        onChange={(e) =>
                          setConventions({
                            ...conventions,
                            currency: e.target.value.toUpperCase(),
                            confirmed: false,
                          })
                        }
                      />
                      <small>Three-letter code. No currency conversion.</small>
                    </label>
                    <label>
                      Date convention
                      <select
                        aria-label="Date convention"
                        value={conventions.dateOrder}
                        onChange={(e) =>
                          setConventions({
                            ...conventions,
                            dateOrder: e.target
                              .value as Conventions["dateOrder"],
                            confirmed: false,
                          })
                        }
                      >
                        <option value="">Choose a convention</option>
                        <option value="dmy">
                          Day first · 01/12/2010 = 1 Dec
                        </option>
                        <option value="mdy">
                          Month first · 01/12/2010 = 12 Jan
                        </option>
                        <option value="ymd">Year first · 2010/12/01</option>
                      </select>
                      <small>
                        ISO dates are also supported. Four-digit years only.
                      </small>
                    </label>
                    <label>
                      Number convention
                      <select
                        aria-label="Number convention"
                        value={conventions.numbers}
                        onChange={(e) =>
                          setConventions({
                            ...conventions,
                            numbers: e.target.value as Conventions["numbers"],
                            confirmed: false,
                          })
                        }
                      >
                        <option value="">Choose a convention</option>
                        <option value="dot">Decimal point · 1,234.56</option>
                        <option value="comma">Decimal comma · 1.234,56</option>
                      </select>
                      <small>
                        Grouping is optional; separators must be consistent.
                      </small>
                    </label>
                  </div>
                  <label className="check-line">
                    <input
                      type="checkbox"
                      disabled={!mappingReady || !conventionsReady}
                      checked={conventions.confirmed}
                      onChange={(e) =>
                        setConventions({
                          ...conventions,
                          confirmed: e.target.checked,
                        })
                      }
                    />
                    <span>
                      I confirm the column matches, one currency and these
                      conventions for this file.
                    </span>
                  </label>
                </section>
                <Notes value={notes} onChange={setNotes} />
                <section className="panel preview-panel">
                  <div className="section-heading">
                    <div>
                      <h2>A glimpse of the original</h2>
                      <p>
                        First 5 source records. Your original file will stay
                        unchanged.
                      </p>
                    </div>
                    <span className="pill muted">READ ONLY</span>
                  </div>
                  <RawTable
                    headers={loaded.dataset.headers}
                    rows={rows.slice(0, 5)}
                    mapping={mapping}
                  />
                </section>
                {loaded.dataset.attribution && <Attribution />}
                <div className="bottom-actions">
                  <button
                    className="secondary"
                    onClick={() => setConfirmReset(true)}
                  >
                    <ArrowLeft size={16} /> Choose another file
                  </button>
                  <button
                    className="primary"
                    disabled={
                      busy ||
                      !conventions.confirmed ||
                      !conventions.dateOrder ||
                      !conventions.numbers ||
                      !mappingReady ||
                      !conventionsReady
                    }
                    onClick={startReview}
                  >
                    {busy ? "Checking locally…" : "Check report readiness"}
                    <ArrowRight size={16} />
                  </button>
                </div>
              </>
            )}

            {stage === "review" && snapshot && analysis && (
              <>
                <div className="review-intro">
                  <div>
                    <div className="eyebrow">02 / REVIEW & RESOLVE</div>
                    <h1>
                      {ready
                        ? "A table ready for its next step."
                        : "Good decisions start here."}
                    </h1>
                    <p>
                      {ready
                        ? "Your stated checks pass. Take one final look at the calculation."
                        : "Review the evidence. Make a correction only when you mean it."}
                    </p>
                  </div>
                  <button
                    className="secondary"
                    disabled={!snapshot.canUndo || busy}
                    onClick={undo}
                  >
                    <RotateCcw size={15} /> Undo last decision
                  </button>
                </div>
                <div className="metric-grid">
                  <Metric
                    label="SOURCE RECORDS"
                    value={num(
                      analysis.summary.included + analysis.summary.excluded,
                    )}
                    detail={`${snapshot.dataset.headers.length} columns · ${snapshot.conventions.currency}`}
                  />
                  <Metric
                    label="INCLUDED"
                    value={num(analysis.summary.included)}
                    detail={`${num(analysis.summary.calculable)} currently calculable`}
                  />
                  <Metric
                    label="NEED YOUR REVIEW"
                    value={num(analysis.summary.unresolved)}
                    detail={`${num(analysis.blockingRecords)} blocking · ${num(analysis.warningRecords)} warning`}
                    attention={analysis.summary.unresolved > 0}
                  />
                  <Metric
                    label="EXPLICITLY EXCLUDED"
                    value={num(analysis.summary.excluded)}
                    detail="Every exclusion has a reason"
                  />
                </div>
                <div className="review-layout">
                  <div className="review-main">
                    <div className="tabbar">
                      <button
                        className={!recordTab ? "selected" : ""}
                        onClick={() => {
                          setRecordTab(false);
                          setPage(0);
                        }}
                      >
                        Readiness checks <span>{pending.length}</span>
                      </button>
                      <button
                        className={recordTab ? "selected" : ""}
                        onClick={() => {
                          setRecordTab(true);
                          setPage(0);
                          setSelected(new Set());
                        }}
                      >
                        Source records
                      </button>
                    </div>
                    {!recordTab ? (
                      <>
                        <div className="check-grid">
                          {GROUPS.map((g) => {
                            const count = pending.filter((i) =>
                              inGroup(i, g.id),
                            ).length;
                            const Icon = g.icon;
                            return (
                              <button
                                key={g.id}
                                className={`check-card ${group === g.id ? "selected" : ""}`}
                                onClick={() => switchGroup(g.id)}
                              >
                                <Icon size={17} />
                                <strong>{g.label}</strong>
                                <span
                                  className={count ? "count" : "count cleared"}
                                >
                                  {count || <Check size={13} />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <section className="panel issue-panel">
                          <div className="section-heading">
                            <div>
                              <h2>
                                {GROUPS.find((g) => g.id === group)?.label}
                              </h2>
                              <p>
                                {
                                  GROUPS.find((g) => g.id === group)
                                    ?.description
                                }
                              </p>
                            </div>
                          </div>
                          {(group === "duplicate" || group === "warnings") && (
                            <label className="check-line slim">
                              <input
                                type="checkbox"
                                checked={reviewed}
                                onChange={(e) => {
                                  setReviewed(e.target.checked);
                                  setPage(0);
                                  setSelected(new Set());
                                }}
                              />{" "}
                              Show acknowledged warnings
                            </label>
                          )}
                          {visibleIssues.length ? (
                            <>
                              <div className="selection-bar">
                                <label className="check-line slim">
                                  <input
                                    type="checkbox"
                                    aria-label="Select all issues in this check"
                                    checked={
                                      visibleIssues.filter((i) => !i.reviewed)
                                        .length > 0 &&
                                      visibleIssues
                                        .filter((i) => !i.reviewed)
                                        .every((i) => selected.has(i.id))
                                    }
                                    onChange={(e) =>
                                      setSelected(
                                        e.target.checked
                                          ? new Set(
                                              visibleIssues
                                                .filter((i) => !i.reviewed)
                                                .map((i) => i.id),
                                            )
                                          : new Set(),
                                      )
                                    }
                                  />
                                  <span>
                                    Select all{" "}
                                    {num(
                                      visibleIssues.filter((i) => !i.reviewed)
                                        .length,
                                    )}{" "}
                                    {group === "format"
                                      ? "proposed changes"
                                      : "issues"}
                                  </span>
                                </label>
                                <small>
                                  {selected.size
                                    ? `${num(selected.size)} selected`
                                    : "Nothing changes until you approve"}
                                </small>
                              </div>
                              <div className="table-scroll">
                                <table className="issue-table">
                                  <thead>
                                    <tr>
                                      <th aria-label="Selection" />
                                      <th>SOURCE RECORD</th>
                                      <th>
                                        {group === "duplicate"
                                          ? "RECORD EVIDENCE"
                                          : "FIELD & CURRENT VALUE"}
                                      </th>
                                      <th>
                                        {group === "format"
                                          ? "PROPOSED VALUE"
                                          : "REVIEW"}
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {pageIssues.map((issue) => (
                                      <tr
                                        key={issue.id}
                                        className={
                                          selected.has(issue.id)
                                            ? "row-selected"
                                            : ""
                                        }
                                      >
                                        <td>
                                          <input
                                            type="checkbox"
                                            aria-label={`Select record ${issue.record} ${issue.field ?? issue.kind}`}
                                            checked={selected.has(issue.id)}
                                            disabled={issue.reviewed}
                                            onChange={() => toggle(issue.id)}
                                          />
                                        </td>
                                        <td>
                                          <strong className="record-number">
                                            #{num(issue.record)}
                                          </strong>
                                          <span
                                            className={`issue-severity ${issue.reviewed ? "is-reviewed" : issue.severity}`}
                                          >
                                            {issue.reviewed
                                              ? "Reviewed"
                                              : issue.severity === "blocking"
                                                ? "Needs a decision"
                                                : "Warning"}
                                          </span>
                                        </td>
                                        <td>
                                          {group === "duplicate" ? (
                                            <>
                                              <span className="cell-label">
                                                {rows.find(
                                                  (r) =>
                                                    r.record === issue.record,
                                                )?.values[mapping.invoice!] ??
                                                  "Exact row"}
                                              </span>
                                              <p className="cell-explanation">
                                                {issue.message}
                                              </p>
                                              <div className="row-peek">
                                                {
                                                  rows.find(
                                                    (r) =>
                                                      r.record === issue.record,
                                                  )?.values[mapping.country!]
                                                }{" "}
                                                · Qty{" "}
                                                {
                                                  rows.find(
                                                    (r) =>
                                                      r.record === issue.record,
                                                  )?.values[mapping.quantity!]
                                                }
                                              </div>
                                            </>
                                          ) : (
                                            <>
                                              <span className="cell-label">
                                                {issue.field &&
                                                  LABELS[issue.field]}
                                              </span>
                                              <code
                                                className={
                                                  issue.kind === "missing"
                                                    ? "missing-value"
                                                    : ""
                                                }
                                              >
                                                {issue.before
                                                  ? JSON.stringify(issue.before)
                                                  : "Empty value"}
                                              </code>
                                              {group !== "format" && (
                                                <p className="cell-explanation">
                                                  {issue.message}
                                                </p>
                                              )}
                                            </>
                                          )}
                                        </td>
                                        <td>
                                          {issue.proposed !== undefined ? (
                                            <div className="proposed-value">
                                              <ArrowRight size={13} />
                                              <code>
                                                {JSON.stringify(issue.proposed)}
                                              </code>
                                            </div>
                                          ) : issue.field && !issue.reviewed ? (
                                            <button
                                              className="text-button"
                                              onClick={() => {
                                                setEditing(issue);
                                                setEditValue(issue.before);
                                                setReason("");
                                              }}
                                            >
                                              Edit verified value{" "}
                                              <ArrowRight size={12} />
                                            </button>
                                          ) : (
                                            <span className="fine-print">
                                              {issue.reviewed
                                                ? "Acknowledged"
                                                : "Keep or exclude explicitly"}
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                              <Pagination
                                page={page}
                                total={visibleIssues.length}
                                onPage={setPage}
                              />
                              {selected.size > 0 && (
                                <div className="decision-box">
                                  <div>
                                    <strong>
                                      {group === "format"
                                        ? "Approve the exact changes shown above"
                                        : `Your decision for ${num(selectedRecords.length)} selected record${selectedRecords.length === 1 ? "" : "s"}`}
                                    </strong>
                                    <p>
                                      {group === "format"
                                        ? "Only selected mapped values change. You can undo this decision."
                                        : "Exclusions remove whole records from the calculation. Acknowledgements keep the original values."}
                                    </p>
                                  </div>
                                  {group !== "format" && (
                                    <label>
                                      Reason for this decision
                                      <input
                                        aria-label="Review reason"
                                        placeholder="e.g. Verified repeat order lines; keep both records"
                                        value={reason}
                                        onChange={(e) =>
                                          setReason(e.target.value)
                                        }
                                      />
                                    </label>
                                  )}
                                  <div className="decision-actions">
                                    {group === "format" ? (
                                      <button
                                        className="primary"
                                        disabled={busy}
                                        onClick={() =>
                                          act({
                                            kind: "normalise",
                                            issueIds: [...selected],
                                          })
                                        }
                                      >
                                        <CheckCheck size={16} /> Apply{" "}
                                        {num(selected.size)}{" "}
                                        {selected.size === 1
                                          ? "correction"
                                          : "corrections"}
                                      </button>
                                    ) : (
                                      <>
                                        {selectedIssues.every(
                                          (i) => i.severity === "warning",
                                        ) && (
                                          <button
                                            className="primary"
                                            disabled={busy || !reason.trim()}
                                            onClick={() =>
                                              act({
                                                kind: "acknowledge",
                                                issueIds: [...selected],
                                                reason,
                                              })
                                            }
                                          >
                                            <Check size={16} /> Keep &
                                            acknowledge warnings
                                          </button>
                                        )}
                                        <button
                                          className="danger-outline"
                                          disabled={busy || !reason.trim()}
                                          onClick={() =>
                                            act({
                                              kind: "exclude",
                                              records: selectedRecords,
                                              reason,
                                            })
                                          }
                                        >
                                          Exclude {num(selectedRecords.length)}{" "}
                                          selected{" "}
                                          {selectedRecords.length === 1
                                            ? "record"
                                            : "records"}
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="empty-check">
                              <span>
                                <CircleCheck size={26} />
                              </span>
                              <h3>
                                {analysis.summary.included
                                  ? "This check is clear."
                                  : "No included records remain."}
                              </h3>
                              <p>
                                {!analysis.summary.included
                                  ? "At least one source record must remain included. Undo the last exclusion to continue."
                                  : group === "format"
                                    ? "Mapped values use the confirmed formats. No automatic corrections were made."
                                    : "There are no outstanding issues in this check."}
                              </p>
                              <button
                                className="text-button"
                                disabled={
                                  busy ||
                                  (!analysis.summary.included &&
                                    !snapshot.canUndo)
                                }
                                onClick={() => {
                                  if (!analysis.summary.included) {
                                    void undo();
                                    return;
                                  }
                                  const next = GROUPS.find((g) =>
                                    pending.some((i) => inGroup(i, g.id)),
                                  );
                                  if (next) switchGroup(next.id);
                                  else verifyResult();
                                }}
                              >
                                {!analysis.summary.included
                                  ? "Restore included records"
                                  : pending.length
                                    ? "Go to the next check"
                                    : "Verify the result"}{" "}
                                <ArrowRight size={14} />
                              </button>
                            </div>
                          )}
                        </section>
                      </>
                    ) : (
                      <section className="panel records-panel">
                        <div className="section-heading">
                          <div>
                            <h2>Stable records. Visible decisions.</h2>
                            <p>
                              Source numbers refer to parsed data records,
                              excluding the header.
                            </p>
                          </div>
                        </div>
                        <label className="check-line slim">
                          <input
                            type="checkbox"
                            checked={excludedOnly}
                            onChange={(e) => {
                              setExcludedOnly(e.target.checked);
                              setPage(0);
                            }}
                          />{" "}
                          Show excluded records only
                        </label>
                        <div className="selection-bar">
                          <label className="check-line slim">
                            <input
                              type="checkbox"
                              aria-label="Select included records on this page"
                              checked={
                                rows.some((r) => !r.excluded) &&
                                rows
                                  .filter((r) => !r.excluded)
                                  .every((r) => recordSelection.has(r.record))
                              }
                              onChange={(e) =>
                                setRecordSelection((current) => {
                                  const next = new Set(current);
                                  rows
                                    .filter((r) => !r.excluded)
                                    .forEach((r) =>
                                      e.target.checked
                                        ? next.add(r.record)
                                        : next.delete(r.record),
                                    );
                                  return next;
                                })
                              }
                            />{" "}
                            Select included records on this page
                          </label>
                          <small>Click a mapped value to edit it.</small>
                        </div>
                        <RawTable
                          headers={snapshot.dataset.headers}
                          rows={rows}
                          mapping={mapping}
                          onEdit={editMappedValue}
                          selection={recordSelection}
                          onSelect={(record) =>
                            setRecordSelection((current) => {
                              const next = new Set(current);
                              next.has(record)
                                ? next.delete(record)
                                : next.add(record);
                              return next;
                            })
                          }
                        />
                        <Pagination
                          page={page}
                          total={rowTotal}
                          onPage={setPage}
                        />
                        {recordSelection.size > 0 && (
                          <div className="decision-box">
                            <strong>
                              {recordSelection.size} source{" "}
                              {recordSelection.size === 1
                                ? "record"
                                : "records"}{" "}
                              selected for explicit exclusion
                            </strong>
                            <p>
                              These whole records will be removed from the
                              calculation and listed with your reason in the
                              evidence bundle.
                            </p>
                            <label>
                              Exclusion reason
                              <input
                                aria-label="Source exclusion reason"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                              />
                            </label>
                            <div className="decision-actions">
                              <button
                                className="danger-outline"
                                disabled={busy || !reason.trim()}
                                onClick={() =>
                                  act({
                                    kind: "exclude",
                                    records: [...recordSelection],
                                    reason,
                                  })
                                }
                              >
                                Exclude {recordSelection.size} source{" "}
                                {recordSelection.size === 1
                                  ? "record"
                                  : "records"}
                              </button>
                            </div>
                          </div>
                        )}
                      </section>
                    )}
                    {snapshot.decisions.length > 0 && (
                      <details className="history panel">
                        <summary>
                          <RotateCcw size={15} /> Approved decisions{" "}
                          <span>{snapshot.decisions.length}</span>
                          <ChevronDown size={15} />
                        </summary>
                        <ol>
                          {snapshot.decisions
                            .slice()
                            .reverse()
                            .map((d) => (
                              <li key={d.id}>
                                <strong>{d.label}</strong>
                                <span>{d.reason}</span>
                                <small>
                                  {new Date(d.at).toLocaleTimeString()}
                                </small>
                              </li>
                            ))}
                        </ol>
                      </details>
                    )}
                  </div>
                  <aside className="summary-rail">
                    <section className="summary-card">
                      <div className="summary-card-top">
                        <Globe2 size={18} />
                        <span>THE CALCULATION</span>
                      </div>
                      <h2>Net sales by country</h2>
                      <p>
                        Quantity × unit price.
                        <br />
                        Signed returns included.
                      </p>
                      <div className="subtotal-label">
                        {ready
                          ? "REVIEWED NET SALES"
                          : "CURRENT CALCULABLE SUBTOTAL"}
                      </div>
                      <div className="summary-total">
                        {money(analysis.summary.total)}
                        <small>{snapshot.conventions.currency}</small>
                      </div>
                      <div className="coverage">
                        {num(analysis.summary.calculable)} of{" "}
                        {num(analysis.summary.included)} included records
                        calculable
                      </div>
                      {!ready && (
                        <div className="summary-warning">
                          <TriangleAlert size={15} />
                          <span>
                            {analysis.summary.included
                              ? "Provisional. Outstanding decisions can change this result."
                              : "No records remain included. Undo an exclusion to retain at least one record."}
                          </span>
                        </div>
                      )}
                      <div className="return-note">
                        <RotateCcw size={15} />
                        <div>
                          <strong>
                            {num(analysis.summary.returnCount)} returns
                            preserved
                          </strong>
                          <span>
                            {money(analysis.summary.returnValue)}{" "}
                            {snapshot.conventions.currency} signed value
                          </span>
                        </div>
                      </div>
                      <div className={`readiness ${ready ? "ready" : ""}`}>
                        <span />
                        {ready
                          ? analysis.summary.excluded
                            ? "Ready with exclusions"
                            : "Ready for this calculation"
                          : !analysis.summary.included
                            ? "No included records"
                            : `${num(analysis.summary.unresolved)} records need review`}
                      </div>
                      <button
                        className="primary full"
                        disabled={!ready || busy}
                        onClick={verifyResult}
                      >
                        Verify & export <ArrowRight size={16} />
                      </button>
                      <small className="fine-print">
                        Blocking values must be corrected or excluded. Warnings
                        need your review.
                      </small>
                    </section>
                    <div className="scan-note">
                      <ShieldCheck size={15} />
                      <span>
                        Last check: {Math.round(analysis.scanMs)} ms
                        <br />
                        All checks rerun after each decision.
                      </span>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setHelp(true)}
                    >
                      Understand these checks <ArrowRight size={13} />
                    </button>
                  </aside>
                </div>
              </>
            )}

            {stage === "export" && snapshot && analysis && ready && (
              <>
                <div className="eyebrow">03 / VERIFY & EXPORT</div>
                <div className="review-intro">
                  <div>
                    <h1>
                      Your result.
                      <br />
                      <span>With the receipts.</span>
                    </h1>
                    <p>
                      Review the totals and take the full evidence bundle with
                      you.
                    </p>
                  </div>
                  <span className="ready-badge">
                    <CircleCheck size={17} />
                    {analysis.summary.excluded
                      ? "Ready with exclusions"
                      : "Ready for this calculation"}
                  </span>
                </div>
                <div className="export-layout">
                  <div>
                    <section className="panel result-panel">
                      <div className="result-top">
                        <div>
                          <span className="overline">
                            REVIEWED NET SALES · {snapshot.conventions.currency}
                          </span>
                          <div
                            className="hero-total"
                            data-testid="reviewed-total"
                          >
                            {money(analysis.summary.total)}
                          </div>
                          <p>
                            {analysis.summary.startDate} —{" "}
                            {analysis.summary.endDate}
                            <br />
                            <span>
                              Period represented by included, calculable
                              records.
                            </span>
                          </p>
                        </div>
                        <div className="result-counts">
                          <span>
                            <strong>{num(analysis.summary.included)}</strong>{" "}
                            included
                          </span>
                          <span>
                            <strong>{num(analysis.summary.excluded)}</strong>{" "}
                            excluded
                          </span>
                          <span>
                            <strong>{num(analysis.summary.unresolved)}</strong>{" "}
                            unresolved
                          </span>
                        </div>
                      </div>
                      <div className="country-heading">
                        <h2>Net sales by country</h2>
                        <span>
                          {analysis.summary.countries.length} exact country
                          labels
                        </span>
                      </div>
                      <div className="table-scroll">
                        <table className="country-table">
                          <thead>
                            <tr>
                              <th>COUNTRY</th>
                              <th>INCLUDED RECORDS</th>
                              <th>
                                NET SALES ({snapshot.conventions.currency})
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {analysis.summary.countries.map((country) => (
                              <tr key={country.country}>
                                <td>
                                  <span className="country-dot" />
                                  {country.country}
                                </td>
                                <td>{num(country.records)}</td>
                                <td>{money(country.total)}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr>
                              <td>Overall</td>
                              <td>{num(analysis.summary.included)}</td>
                              <td>{money(analysis.summary.total)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                      <p className="fine-print">
                        Totals are summed before rounding to two decimal places.
                        Displayed country totals may not sum exactly due to
                        rounding.
                      </p>
                      <div className="result-return">
                        <RotateCcw size={17} />
                        <span>
                          <strong>
                            {num(analysis.summary.returnCount)} returns retained
                          </strong>{" "}
                          · {money(analysis.summary.returnValue)}{" "}
                          {snapshot.conventions.currency} signed return value.
                        </span>
                      </div>
                    </section>
                    <section className="panel baseline-panel">
                      <div className="section-heading">
                        <div>
                          <h2>A transparent starting point</h2>
                          <p>
                            The original-data subtotal is limited to source
                            records we can parse under your conventions.
                          </p>
                        </div>
                      </div>
                      <div className="baseline-values">
                        <div>
                          <span>ORIGINAL CALCULABLE SUBTOTAL</span>
                          <strong>
                            {money(analysis.original.total)}{" "}
                            <small>{snapshot.conventions.currency}</small>
                          </strong>
                          <p>
                            {num(analysis.original.calculable)} of{" "}
                            {num(
                              snapshot.dataset ? analysis.original.included : 0,
                            )}{" "}
                            source records calculable
                          </p>
                        </div>
                        <ArrowRight size={20} />
                        <div>
                          <span>REVIEWED RESULT</span>
                          <strong>
                            {money(analysis.summary.total)}{" "}
                            <small>{snapshot.conventions.currency}</small>
                          </strong>
                          <p>
                            {num(analysis.summary.calculable)} of{" "}
                            {num(analysis.summary.included)} included records
                            calculable
                          </p>
                        </div>
                      </div>
                      <div className="info-note">
                        An incomplete subtotal is not a complete baseline.
                        Exclusions and corrections can both change the total.
                      </div>
                    </section>
                    <Notes
                      value={notes}
                      onChange={(v) => {
                        setNotes(v);
                        setExported(false);
                      }}
                    />
                    {snapshot.dataset.attribution && <Attribution />}
                  </div>
                  <aside>
                    <section className="panel export-card">
                      <span className="icon-square">
                        <FolderOpen size={23} />
                      </span>
                      <h2>
                        The whole paper trail.
                        <br />
                        One download.
                      </h2>
                      <p>
                        Your reviewed data and the evidence behind the result,
                        packaged together.
                      </p>
                      <ul>
                        {[
                          [
                            "Reviewed CSV",
                            "Original column order; unmapped values intact",
                          ],
                          [
                            "Excluded records",
                            "Source references and explicit reasons",
                          ],
                          [
                            "Country sales summary",
                            "Exact decimal totals and currency",
                          ],
                          [
                            "Change log & record map",
                            "Approved decisions, before and after",
                          ],
                          [
                            "Readiness report",
                            "Conventions, source hash and limitations",
                          ],
                        ].map(([title, detail]) => (
                          <li key={title}>
                            <FileText size={16} />
                            <div>
                              <strong>{title}</strong>
                              <span>{detail}</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                      <button
                        className="primary full"
                        onClick={exportBundle}
                        disabled={busy || !ready}
                      >
                        <ArrowDownToLine size={17} />
                        {busy
                          ? "Building your bundle…"
                          : exported
                            ? "Download bundle again"
                            : "Download evidence bundle"}
                      </button>
                      <small>
                        ZIP archive · generated entirely in your browser
                      </small>
                      {exported && (
                        <div className="download-success" role="status">
                          <CircleCheck size={16} /> Evidence bundle downloaded
                        </div>
                      )}
                    </section>
                    <div className="session-note">
                      <LockKeyhole size={16} />
                      <p>
                        This session lives in this tab. Reloading clears your
                        file and review decisions. Keep the bundle to save your
                        work.
                      </p>
                    </div>
                    <div className="hash-note">
                      <strong>SOURCE FILE · SHA-256</strong>
                      <code>{snapshot.dataset.hash}</code>
                    </div>
                  </aside>
                </div>
                <div className="bottom-actions">
                  <button
                    className="secondary"
                    onClick={() => {
                      setStage("review");
                      setPage(0);
                    }}
                  >
                    <ArrowLeft size={16} /> Back to review
                  </button>
                  <button
                    className="text-button"
                    onClick={() => setConfirmReset(true)}
                  >
                    <Plus size={15} /> Start a new analysis
                  </button>
                </div>
              </>
            )}
            <footer>
              <span>
                TableReady<span className="brand-dot">.</span>{" "}
                <span className="footer-separator">/</span> Clear data.
                Considered decisions.
              </span>
              <span>Built for one useful calculation.</span>
            </footer>
          </fieldset>
        </main>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        aria-label="Open sales CSV"
        disabled={busy || stage !== "open"}
        tabIndex={-1}
        onChange={(e) => {
          if (e.target.files?.[0]) void loadFile(e.target.files[0]);
        }}
      />
      {notice && (
        <div className="toast" role="status">
          <CircleCheck size={17} />
          {notice}
        </div>
      )}
      {help && (
        <Modal title="What “ready” means" onClose={() => setHelp(false)}>
          <p>
            TableReady checks whether a single sales CSV can support{" "}
            <strong>net sales by country</strong> over its represented period.
          </p>
          <div className="formula">Net sales = Σ (quantity × unit price)</div>
          <p>
            Negative quantities remain as returns. We sum exact decimal values
            before rounding displayed totals to two places.
          </p>
          <p>
            Ready means required values parse, formatting issues are resolved,
            and warnings are reviewed. Any explicitly excluded records are
            disclosed as “Ready with exclusions.”
          </p>
          <p>
            Source facts and the declared currency are not independently
            verified. This calculation does not establish accounting revenue
            recognition. Country labels use exact text; no fuzzy merging or
            missing-value inference is performed.
          </p>
          <p>
            Files and decisions stay in this tab’s memory. The application has
            no upload endpoint, account, analytics or runtime AI. Reloading
            clears the session.
          </p>
          <button className="primary full" onClick={() => setHelp(false)}>
            Understood <Check size={16} />
          </button>
        </Modal>
      )}
      {confirmReset && (
        <Modal
          title="Start a fresh workspace?"
          onClose={() => setConfirmReset(false)}
        >
          <p>
            This clears the current file, report context and review decisions
            from this tab.
            {!exported &&
              " Download an evidence bundle first if you want to keep completed work."}
          </p>
          <div className="modal-actions">
            <button
              className="secondary"
              onClick={() => setConfirmReset(false)}
            >
              Keep this session
            </button>
            <button className="primary" onClick={reset}>
              Start fresh <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
      {editing && (
        <Modal
          title={`Edit verified value · source #${editing.record}`}
          onClose={() => setEditing(null)}
        >
          <p>
            {LABELS[editing.field!]} · Original current value:{" "}
            <code>{JSON.stringify(editing.before)}</code>
          </p>
          <p className="fine-print">
            Only enter a value you can verify. TableReady does not infer missing
            facts. All checks rerun after the edit.
          </p>
          <label>
            Verified value
            <input
              autoFocus
              aria-label="Verified value"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
            />
          </label>
          <label>
            Reason / verification source
            <input
              aria-label="Edit reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Where did this value come from?"
            />
          </label>
          <button
            className="primary full"
            disabled={busy || !reason.trim() || editValue === editing.before}
            onClick={() =>
              act({
                kind: "manual",
                edits: [
                  {
                    record: editing.record,
                    column: editing.column!,
                    after: editValue,
                  },
                ],
                reason,
              })
            }
          >
            Approve this edit <Check size={16} />
          </button>
        </Modal>
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  attention,
}: {
  label: string;
  value: string;
  detail: string;
  attention?: boolean;
}) {
  return (
    <div className={`metric ${attention ? "attention" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
function Notes({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <section className="panel notes-panel">
      <div>
        <Mic size={18} />
        <h2>
          Report context <span>optional</span>
        </h2>
        <span className="dictation-hint">Works with Wispr dictation</span>
      </div>
      <textarea
        aria-label="Report context"
        maxLength={2000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="What is this report for? Add context by typing or dictating with Wispr…"
      />
      <p className="fine-print">
        Saved as ordinary notes in your report. Notes never change calculations
        or execute instructions.
      </p>
    </section>
  );
}
function Attribution() {
  return (
    <p className="attribution">
      <Leaf size={15} />
      <span>
        Example adapted from{" "}
        <a
          href="https://archive.ics.uci.edu/dataset/352/online+retail"
          target="_blank"
          rel="noreferrer"
        >
          Chen, D. (2015), UCI Online Retail
        </a>{" "}
        ·{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 4.0
        </a>
        . First 5,000 records plus disclosed demo changes.{" "}
        <a
          href="/fixtures/fixture-manifest.json"
          target="_blank"
          rel="noreferrer"
        >
          View fixture manifest ↗
        </a>
      </span>
    </p>
  );
}
function RawTable({
  headers,
  rows,
  mapping,
  onEdit,
  selection,
  onSelect,
}: {
  headers: string[];
  rows: RowView[];
  mapping: Mapping;
  onEdit?: (row: RowView, column: number) => void;
  selection?: Set<number>;
  onSelect?: (record: number) => void;
}) {
  return (
    <div className="table-scroll">
      <table className="raw-table">
        <thead>
          <tr>
            {onSelect && <th aria-label="Select records" />}
            <th>SOURCE #</th>
            {headers.map((h, i) => (
              <th key={i}>
                {h}
                {Object.entries(mapping).some(([, c]) => c === i) && (
                  <span className="mapped-dot" />
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.record} className={r.excluded ? "excluded-row" : ""}>
              {onSelect && (
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select source record ${r.record}`}
                    checked={selection?.has(r.record) ?? false}
                    disabled={r.excluded}
                    onChange={() => onSelect(r.record)}
                  />
                </td>
              )}
              <td>
                <strong>#{r.record}</strong>
                {r.excluded && (
                  <span title={r.reason}>Excluded: {r.reason}</span>
                )}
              </td>
              {r.values.map((v, i) => (
                <td
                  key={i}
                  className={v !== r.original[i] ? "edited-cell" : ""}
                  title={v !== r.original[i] ? `Before: ${r.original[i]}` : v}
                >
                  {onEdit &&
                  !r.excluded &&
                  Object.values(mapping).includes(i) ? (
                    <button
                      className="editable-value"
                      aria-label={`Edit ${headers[i]} in source record ${r.record}`}
                      onClick={() => onEdit(r, i)}
                    >
                      {v || <span className="empty-value">empty</span>}
                    </button>
                  ) : (
                    v || <span className="empty-value">empty</span>
                  )}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={headers.length + 1 + (onSelect ? 1 : 0)}>
                No records to display.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function Pagination({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (n: number) => void;
}) {
  return (
    <div className="pagination">
      <span>
        {total
          ? `${num(page * 20 + 1)}–${num(Math.min((page + 1) * 20, total))} of ${num(total)}`
          : "0 records"}
      </span>
      <div>
        <button
          aria-label="Previous page"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        <span>Page {page + 1}</span>
        <button
          aria-label="Next page"
          disabled={(page + 1) * 20 >= total}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prior = document.activeElement as HTMLElement;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        const items = ref.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]",
        );
        const first = items[0],
          last = items[items.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === ref.current)
        ) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      prior?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
      >
        <div className="modal-heading">
          <h2>{title}</h2>
          <button aria-label="Close dialog" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
