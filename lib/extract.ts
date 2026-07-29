// Client-side video frame extraction using a <video> element + <canvas>.
// The video is decoded locally by the browser and never uploaded anywhere.

export type SampleMode = "interval" | "count";
export type ImageFormat = "image/jpeg" | "image/png";

export interface ExtractOptions {
  mode: SampleMode;
  // interval mode: seconds between frames. count mode: total number of frames.
  value: number;
  // Downscale so the longest edge is at most this many px (0 = keep original).
  maxLongEdge: number;
  format: ImageFormat;
  quality: number; // 0..1, JPEG only
  startTime?: number;
  endTime?: number;
}

export interface Frame {
  index: number;
  time: number; // seconds into the video
  blob: Blob;
  url: string; // object URL for display / download
  width: number;
  height: number;
}

export interface VideoMeta {
  duration: number;
  width: number;
  height: number;
}

function fmtTimestamp(t: number): string {
  const total = Math.max(0, t);
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  const ms = Math.round((total - Math.floor(total)) * 1000);
  return `${String(m).padStart(2, "0")}-${String(s).padStart(2, "0")}-${String(
    ms
  ).padStart(3, "0")}`;
}

export function frameFilename(frame: Frame, format: ImageFormat): string {
  const ext = format === "image/png" ? "png" : "jpg";
  const n = String(frame.index + 1).padStart(3, "0");
  return `frame_${n}_t${fmtTimestamp(frame.time)}.${ext}`;
}

export function loadVideo(file: File): Promise<{ video: HTMLVideoElement; url: string; meta: VideoMeta }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    const cleanupAndReject = (msg: string) => {
      URL.revokeObjectURL(url);
      reject(new Error(msg));
    };

    video.onloadedmetadata = () => {
      if (!video.duration || !isFinite(video.duration)) {
        cleanupAndReject("Could not read this video's duration.");
        return;
      }
      resolve({
        video,
        url,
        meta: {
          duration: video.duration,
          width: video.videoWidth,
          height: video.videoHeight,
        },
      });
    };
    video.onerror = () =>
      cleanupAndReject(
        "This video format can't be decoded by your browser (try an MP4/H.264 or WebM file)."
      );
  });
}

export function planTimestamps(meta: VideoMeta, opts: ExtractOptions): number[] {
  const start = Math.max(0, opts.startTime ?? 0);
  const end = Math.min(meta.duration, opts.endTime ?? meta.duration);
  const span = Math.max(0, end - start);
  const times: number[] = [];

  if (opts.mode === "count") {
    const n = Math.max(1, Math.floor(opts.value));
    if (n === 1) {
      times.push(start + span / 2);
    } else {
      for (let i = 0; i < n; i++) {
        times.push(start + (span * i) / (n - 1));
      }
    }
  } else {
    const step = Math.max(0.02, opts.value);
    for (let t = start; t <= end + 1e-6; t += step) {
      times.push(Math.min(t, end));
    }
  }
  // Nudge the very last timestamp back a hair so the seek lands on a real frame.
  return times.map((t) => Math.min(t, Math.max(0, meta.duration - 0.02)));
}

function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      video.removeEventListener("seeked", onSeeked);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      video.removeEventListener("seeked", onSeeked);
      reject(new Error(`Timed out seeking to ${time.toFixed(2)}s`));
    }, 15000);
    video.addEventListener("seeked", onSeeked);
    video.currentTime = time;
  });
}

export async function extractFrames(
  file: File,
  opts: ExtractOptions,
  onProgress?: (done: number, total: number) => void,
  signal?: { cancelled: boolean }
): Promise<{ frames: Frame[]; meta: VideoMeta }> {
  const { video, url, meta } = await loadVideo(file);
  const times = planTimestamps(meta, opts);

  // Work out the output dimensions once (aspect preserved).
  let outW = meta.width;
  let outH = meta.height;
  if (opts.maxLongEdge > 0) {
    const long = Math.max(meta.width, meta.height);
    if (long > opts.maxLongEdge) {
      const scale = opts.maxLongEdge / long;
      outW = Math.round(meta.width * scale);
      outH = Math.round(meta.height * scale);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    URL.revokeObjectURL(url);
    throw new Error("Could not get a 2D canvas context.");
  }

  const frames: Frame[] = [];
  try {
    for (let i = 0; i < times.length; i++) {
      if (signal?.cancelled) break;
      await seek(video, times[i]);
      ctx.drawImage(video, 0, 0, outW, outH);
      const blob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, opts.format, opts.format === "image/jpeg" ? opts.quality : undefined)
      );
      if (!blob) continue;
      frames.push({
        index: i,
        time: times[i],
        blob,
        url: URL.createObjectURL(blob),
        width: outW,
        height: outH,
      });
      onProgress?.(i + 1, times.length);
    }
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
    video.load();
  }

  return { frames, meta };
}

// Rough Anthropic image-token estimate: tokens ~= (w * h) / 750.
export function estimateTokens(w: number, h: number): number {
  return Math.round((w * h) / 750);
}
