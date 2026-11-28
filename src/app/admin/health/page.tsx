"use client";

import { useState, useEffect, useRef } from "react";
import { AlertCircle, Check, CheckCircle2, Clock, Loader2, UploadCloud } from "lucide-react";
import StatusMessage from "@/components/ui/StatusMessage";
import Badge, { type BadgeVariant } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

interface HealthStatus {
  hasData: boolean;
  generatedAt?: string;
  dataFrom?: string;
  dataTo?: string;
  dbUpdatedAt?: string;
}

interface JobState {
  jobId: string;
  status: "pending" | "processing" | "complete" | "error" | "skipped";
  progress: number;
  step: string;
  error?: string;
}

const PIPELINE_STEPS = [
  { label: "Extracting ZIP", from: 0, to: 12 },
  { label: "Parsing Apple Health XML", from: 12, to: 47 },
  { label: "Parsing GPS Routes", from: 47, to: 63 },
  { label: "Parsing ECG recordings", from: 63, to: 75 },
  { label: "Exporting metrics", from: 75, to: 82 },
  { label: "Saving to database", from: 82, to: 97 },
  { label: "Done", from: 97, to: 100 },
];

function getActiveStep(progress: number) {
  for (let i = PIPELINE_STEPS.length - 1; i >= 0; i--) {
    if (progress >= PIPELINE_STEPS[i].from) return i;
  }
  return 0;
}

export default function HealthDataPage() {
  const [status, setStatus] = useState<HealthStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [job, setJob] = useState<JobState | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const evtSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    fetchStatus();
  }, []);

  async function fetchStatus() {
    setLoadingStatus(true);
    try {
      const res = await fetch("/api/admin/health/status");
      if (res.ok) {
        const json = await res.json();
        setStatus(json.data);
      }
    } finally {
      setLoadingStatus(false);
    }
  }

  function handleFile(file: File) {
    if (!file.name.endsWith(".zip")) {
      alert("Please upload a .zip file (Apple Health export).");
      return;
    }
    uploadFile(file);
  }

  async function uploadFile(file: File) {
    // Close any existing SSE
    evtSourceRef.current?.close();
    setJob({
      jobId: "",
      status: "pending",
      progress: 0,
      step: "Uploading...",
    });

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/admin/health-upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        setJob((j) => j && { ...j, status: "error", error: err.message || "Upload failed" });
        return;
      }
      const { jobId } = await res.json();
      setJob((j) => j && { ...j, jobId, step: "Queued..." });
      openSSE(jobId);
    } catch (err) {
      setJob((j) => j && { ...j, status: "error", error: String(err) });
    }
  }

  function openSSE(jobId: string) {
    const es = new EventSource(`/api/admin/health-upload/${jobId}/progress`);
    evtSourceRef.current = es;

    es.onmessage = (e) => {
      const state: JobState = JSON.parse(e.data);
      setJob(state);
      if (state.status === "complete" || state.status === "skipped") {
        es.close();
        fetchStatus();
      }
      if (state.status === "error") {
        es.close();
      }
    };

    es.onerror = () => {
      es.close();
      setJob((j) =>
        j && j.status !== "complete" && j.status !== "skipped"
          ? { ...j, status: "error", error: "Connection to server lost." }
          : j
      );
    };
  }

  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); setDragging(true); };
  const onDragLeave = () => setDragging(false);
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const isRunning = job && (job.status === "pending" || job.status === "processing");
  const activeStep = job ? getActiveStep(job.progress) : -1;

  return (
    <div className="space-y-10">
      <header className="border-b border-border pb-8">
        <p className="micro-cap text-muted-foreground">Admin / Data Pipeline</p>
        <h1 className="mt-3 display-lg text-foreground">Health Data</h1>
        <p className="mt-3 caption text-muted-foreground">
          Upload your Apple Health export ZIP to refresh the performance dashboard.
        </p>
      </header>

      {/* Status card */}
      <section className="border border-border">
        <h2 className="border-b border-border px-5 py-4 micro-cap text-muted-foreground">
          Current Data
        </h2>
        {loadingStatus ? (
          <div className="p-5">
            <StatusMessage kind="loading" title="Loading..." />
          </div>
        ) : status?.hasData ? (
          <div className="grid grid-cols-2 gap-px bg-border md:grid-cols-4">
            <StatusField label="Data from" value={status.dataFrom ?? "—"} />
            <StatusField label="Data to" value={status.dataTo ?? "—"} />
            <StatusField
              label="Generated at"
              value={status.generatedAt ? new Date(status.generatedAt).toLocaleString() : "—"}
            />
            <StatusField
              label="DB updated"
              value={status.dbUpdatedAt ? new Date(status.dbUpdatedAt).toLocaleString() : "—"}
            />
          </div>
        ) : (
          <p className="p-5 caption text-muted-foreground">No health data loaded yet.</p>
        )}
      </section>

      {/* Upload area */}
      <section className="border border-border">
        <h2 className="border-b border-border px-5 py-4 micro-cap text-muted-foreground">
          Upload New Export
        </h2>
        <div className="p-5">
          <div
            role="button"
            tabIndex={isRunning ? -1 : 0}
            aria-disabled={isRunning ? true : undefined}
            aria-label="Upload Apple Health export"
            className={cn(
              "border border-dashed p-10 text-center transition-colors",
              dragging
                ? "cursor-pointer border-solid border-foreground bg-surface-2"
                : isRunning
                ? "cursor-not-allowed border-border bg-surface"
                : "cursor-pointer border-border hover:border-foreground"
            )}
            onDragOver={isRunning ? undefined : onDragOver}
            onDragLeave={onDragLeave}
            onDrop={isRunning ? undefined : onDrop}
            onClick={() => !isRunning && fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (!isRunning && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            <UploadCloud className="mx-auto mb-4 size-8 text-muted-foreground" aria-hidden />
            <p className="display-sm text-foreground">
              {isRunning ? "Processing in progress..." : "Drop Apple Health export.zip here"}
            </p>
            <p className="mt-2 micro-cap text-muted-foreground">
              {isRunning ? "Please wait" : "or click to select file"}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
          </div>
          <p className="mt-3 micro-cap text-ink-mute">
            Export from iPhone: Health app → Profile → Export All Health Data → Share .zip
          </p>
        </div>
      </section>

      {/* Progress panel */}
      {job && (
        <section className="border border-border" aria-live="polite">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="micro-cap text-muted-foreground">Pipeline Progress</h2>
            <JobStatusBadge status={job.status} />
          </div>
          <div className="space-y-4 p-5">
            {/* Current step label */}
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-sm font-semibold text-foreground">{job.step}</p>
              <p className="metric text-3xl text-foreground">{job.progress}%</p>
            </div>

            {/* Progress bar */}
            <div
              role="progressbar"
              aria-valuenow={job.progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Pipeline progress"
              className="h-1 w-full overflow-hidden bg-border"
            >
              <div
                className={cn(
                  "h-1 bg-foreground transition-[width] duration-500",
                  job.status === "error" && "opacity-40"
                )}
                style={{ width: `${job.progress}%` }}
              />
            </div>

            {/* Step list */}
            <ol className="mt-6 divide-y divide-border border-y border-border">
              {PIPELINE_STEPS.map((step, i) => {
                const isDone = job.progress >= step.to;
                const isActive = i === activeStep && isRunning;
                return (
                  <li key={step.label} className="flex items-center gap-4 py-2.5">
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center border micro-cap",
                        isDone
                          ? "border-foreground bg-foreground text-background"
                          : isActive
                          ? "border-foreground text-foreground"
                          : "border-border text-muted-foreground"
                      )}
                    >
                      {isDone ? <Check className="size-3" aria-label="Done" /> : i + 1}
                    </span>
                    <span
                      className={cn(
                        "text-sm",
                        isDone
                          ? "text-foreground"
                          : isActive
                          ? "font-semibold text-foreground"
                          : "text-muted-foreground"
                      )}
                    >
                      {step.label}
                      {isActive && (
                        <Loader2 className="ml-2 inline size-3 animate-spin" aria-hidden />
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>

            {/* Error message */}
            {job.status === "error" && job.error && (
              <StatusMessage kind="error" className="mt-3">
                {job.error}
              </StatusMessage>
            )}

            {/* Skipped message */}
            {job.status === "skipped" && (
              <StatusMessage kind="info" title="Skipped" className="mt-3 border-dashed border-foreground">
                No new data found — the uploaded export has the same or older data than what is
                already in the database.
              </StatusMessage>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function StatusField({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-background p-5">
      <p className="micro-cap text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

function JobStatusBadge({ status }: { status: JobState["status"] }) {
  const map: Record<
    JobState["status"],
    { label: string; variant: BadgeVariant; icon: React.ReactNode }
  > = {
    pending: {
      label: "Queued",
      variant: "neutral",
      icon: <Clock className="size-3" aria-hidden />,
    },
    processing: {
      label: "Running",
      variant: "info",
      icon: <Loader2 className="size-3 animate-spin" aria-hidden />,
    },
    complete: {
      label: "Complete",
      variant: "success",
      icon: <CheckCircle2 className="size-3" aria-hidden />,
    },
    skipped: {
      label: "Skipped",
      variant: "warning",
      icon: <Clock className="size-3" aria-hidden />,
    },
    error: {
      label: "Failed",
      variant: "destructive",
      icon: <AlertCircle className="size-3" aria-hidden />,
    },
  };
  const { label, variant, icon } = map[status];
  return (
    <Badge variant={variant}>
      {icon}
      {label}
    </Badge>
  );
}
