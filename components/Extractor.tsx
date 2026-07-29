"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  ExtractOptions,
  Frame,
  ImageFormat,
  SampleMode,
  VideoMeta,
  estimateTokens,
  extractFrames,
  frameFilename,
  loadVideo,
  planTimestamps,
} from "@/lib/extract";
import { createZip } from "@/lib/zip";

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Copy an image to the clipboard as PNG (browsers reject image/jpeg on the
// clipboard, so we re-encode to PNG on the fly).
async function copyImageToClipboard(blob: Blob): Promise<void> {
  let pngBlob = blob;
  if (blob.type !== "image/png") {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
    pngBlob = await new Promise<Blob>((res) =>
      canvas.toBlob((b) => res(b!), "image/png")
    );
  }
  await navigator.clipboard.write([
    new ClipboardItem({ "image/png": pngBlob }),
  ]);
}

function prettyTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = (t % 60).toFixed(1);
  return `${m}:${s.padStart(4, "0")}`;
}

export default function Extractor() {
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const [mode, setMode] = useState<SampleMode>("interval");
  const [interval, setIntervalValue] = useState(1); // seconds between frames
  const [count, setCount] = useState(24); // number of frames
  const [maxLongEdge, setMaxLongEdge] = useState(1568);
  const [format, setFormat] = useState<ImageFormat>("image/jpeg");
  const [quality, setQuality] = useState(0.85);

  const cancelRef = useRef({ cancelled: false });
  const inputRef = useRef<HTMLInputElement>(null);

  const opts: ExtractOptions = useMemo(
    () => ({
      mode,
      value: mode === "interval" ? interval : count,
      maxLongEdge,
      format,
      quality,
    }),
    [mode, interval, count, maxLongEdge, format, quality]
  );

  const plannedCount = useMemo(() => {
    if (!meta) return 0;
    return planTimestamps(meta, opts).length;
  }, [meta, opts]);

  const perFrameTokens = useMemo(() => {
    if (!meta) return 0;
    let w = meta.width;
    let h = meta.height;
    const long = Math.max(w, h);
    if (maxLongEdge > 0 && long > maxLongEdge) {
      const s = maxLongEdge / long;
      w = Math.round(w * s);
      h = Math.round(h * s);
    }
    return estimateTokens(w, h);
  }, [meta, maxLongEdge]);

  const totalTokens = plannedCount * perFrameTokens;

  const acceptFile = useCallback(async (f: File) => {
    setError(null);
    setFrames([]);
    setMeta(null);
    setFile(f);
    try {
      const { url, meta } = await loadVideo(f);
      URL.revokeObjectURL(url);
      setMeta(meta);
    } catch (e: any) {
      setError(e?.message ?? "Could not load that video.");
      setFile(null);
    }
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const f = e.dataTransfer.files?.[0];
      if (f) acceptFile(f);
    },
    [acceptFile]
  );

  const run = useCallback(async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setProgress(0);
    frames.forEach((fr) => URL.revokeObjectURL(fr.url));
    setFrames([]);
    cancelRef.current = { cancelled: false };
    try {
      const { frames: out, meta } = await extractFrames(
        file,
        opts,
        (done, total) => setProgress(total ? done / total : 0),
        cancelRef.current
      );
      setMeta(meta);
      setFrames(out);
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong while extracting frames.");
    } finally {
      setBusy(false);
    }
  }, [file, opts, frames]);

  const cancel = useCallback(() => {
    cancelRef.current.cancelled = true;
  }, []);

  const downloadAll = useCallback(() => {
    if (!frames.length) return;
    const entries = frames.map((f) => ({
      name: frameFilename(f, format),
      data: new Uint8Array(0), // placeholder, filled below
    }));
    // Read all blobs then zip.
    Promise.all(frames.map((f) => f.blob.arrayBuffer())).then((buffers) => {
      buffers.forEach((buf, i) => (entries[i].data = new Uint8Array(buf)));
      const zip = createZip(entries);
      const base = (file?.name || "video").replace(/\.[^.]+$/, "");
      downloadBlob(zip, `${base}_frames.zip`);
    });
  }, [frames, format, file]);

  const copyOne = useCallback(async (f: Frame) => {
    try {
      await copyImageToClipboard(f.blob);
      setCopiedIdx(f.index);
      setTimeout(() => setCopiedIdx((c) => (c === f.index ? null : c)), 1200);
    } catch {
      setError(
        "Copy to clipboard was blocked by the browser. Use the Download button instead."
      );
    }
  }, []);

  const reset = useCallback(() => {
    frames.forEach((fr) => URL.revokeObjectURL(fr.url));
    setFrames([]);
    setFile(null);
    setMeta(null);
    setError(null);
    setProgress(0);
  }, [frames]);

  return (
    <div>
      <div
        className={`drop${dragging ? " drag" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) acceptFile(f);
          }}
        />
        <strong>{file ? file.name : "Drop a video here or click to browse"}</strong>
        <span>
          {meta
            ? `${Math.round(meta.duration)}s · ${meta.width}×${meta.height} · ${(
                file!.size /
                1024 /
                1024
              ).toFixed(1)} MB — decoded locally, never uploaded`
            : "MP4 / WebM / MOV — everything happens in your browser"}
        </span>
      </div>

      {error && <div className="error">{error}</div>}

      {file && meta && (
        <>
          <div className="controls">
            <div className="field">
              <label>Sampling</label>
              <div className="seg">
                <button
                  className={mode === "interval" ? "active" : ""}
                  onClick={() => setMode("interval")}
                >
                  Every N sec
                </button>
                <button
                  className={mode === "count" ? "active" : ""}
                  onClick={() => setMode("count")}
                >
                  Fixed count
                </button>
              </div>
            </div>

            {mode === "interval" ? (
              <div className="field">
                <label>Seconds between frames</label>
                <input
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={interval}
                  onChange={(e) =>
                    setIntervalValue(Math.max(0.1, Number(e.target.value) || 0.1))
                  }
                />
              </div>
            ) : (
              <div className="field">
                <label>Number of frames</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={count}
                  onChange={(e) =>
                    setCount(Math.max(1, Math.floor(Number(e.target.value) || 1)))
                  }
                />
              </div>
            )}

            <div className="field">
              <label>Max long edge (px)</label>
              <select
                value={maxLongEdge}
                onChange={(e) => setMaxLongEdge(Number(e.target.value))}
              >
                <option value={1568}>1568 — Claude sweet spot</option>
                <option value={1024}>1024 — smaller / cheaper</option>
                <option value={768}>768 — tiny</option>
                <option value={0}>Original size</option>
              </select>
            </div>

            <div className="field">
              <label>Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ImageFormat)}
              >
                <option value="image/jpeg">JPEG (smaller)</option>
                <option value="image/png">PNG (lossless)</option>
              </select>
            </div>

            {format === "image/jpeg" && (
              <div className="field">
                <label>JPEG quality: {Math.round(quality * 100)}%</label>
                <input
                  type="range"
                  min={0.3}
                  max={1}
                  step={0.05}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                />
              </div>
            )}
          </div>

          <div className="kpis">
            <div className="kpi">
              <div className="n">{plannedCount}</div>
              <div className="l">frames to extract</div>
            </div>
            <div className="kpi">
              <div className="n">~{perFrameTokens.toLocaleString()}</div>
              <div className="l">tokens / frame (Claude est.)</div>
            </div>
            <div className="kpi">
              <div className="n">~{totalTokens.toLocaleString()}</div>
              <div className="l">total image tokens</div>
            </div>
          </div>

          {totalTokens > 120000 && (
            <div className="warnbox">
              ⚠️ ~{totalTokens.toLocaleString()} image tokens is more than a
              standard 200K-token Claude Code session can comfortably hold
              alongside your code and conversation. Increase the interval, drop
              the frame count, or shrink the long edge.
            </div>
          )}

          <div className="row" style={{ marginTop: 18 }}>
            {!busy ? (
              <button className="btn" onClick={run}>
                Extract {plannedCount} frames
              </button>
            ) : (
              <button className="btn secondary" onClick={cancel}>
                Cancel
              </button>
            )}
            <button className="btn ghost" onClick={reset} disabled={busy}>
              Clear
            </button>
            {frames.length > 0 && !busy && (
              <button className="btn secondary" onClick={downloadAll}>
                ⬇ Download all ({frames.length}) as .zip
              </button>
            )}
            {frames.length > 0 && (
              <span className="meta">{frames.length} frames ready</span>
            )}
          </div>

          {busy && (
            <div className="progress">
              <div style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
        </>
      )}

      {frames.length > 0 && (
        <div className="grid">
          {frames.map((f) => (
            <div className="card" key={f.index}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.url} alt={`frame at ${prettyTime(f.time)}`} />
              <div className="bar">
                <span className="t">{prettyTime(f.time)}</span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    className={`iconbtn${copiedIdx === f.index ? " copied" : ""}`}
                    onClick={() => copyOne(f)}
                    title="Copy image to clipboard"
                  >
                    {copiedIdx === f.index ? "✓ Copied" : "Copy"}
                  </button>
                  <button
                    className="iconbtn"
                    onClick={() => downloadBlob(f.blob, frameFilename(f, format))}
                    title="Download this frame"
                  >
                    ⬇
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
