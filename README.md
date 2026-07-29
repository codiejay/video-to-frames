# Video → Frames

Upload a video, get **every frame as a screenshot** you can download or copy one
by one. Built specifically to turn footage into images you can hand to **Claude
Code** (and other vision models) that only accept images, not video.

Everything runs **100% in your browser** — the video is decoded locally and
never uploaded to any server.

## Why this exists

Claude Code in the terminal doesn't accept video. This tool strips a clip into
frames so you can feed them in — either by dropping a folder of images into your
project and `@`-referencing them, or by copying a single frame and pasting it
straight into the prompt.

## Features

- Drag-and-drop a video (MP4 / WebM / MOV).
- Two sampling modes: **every N seconds** or a **fixed number of frames** spread
  evenly across the whole video.
- Per-frame **Download** and **Copy to clipboard** buttons.
- **Download all as .zip** (dependency-free zip writer, no bloat).
- Auto-downscale to the **1568 px** Claude "sweet spot" so you don't waste
  tokens on detail Claude discards anyway.
- Live **token estimate** so you know how much of a session the frames will eat.

## How many frames can I realistically feed Claude Code?

Claude bills each image as roughly `(width × height) / 750` tokens. A frame
downscaled to 1568 px costs about **1,100–1,600 tokens**. A standard Claude Code
session is a **200,000-token** context that also holds your prompt, replies, and
any code it reads.

| Budget for frames | ≈ tokens | Frames @ 1568 px | Good for |
|---|---|---|---|
| Comfortable | ~30K | **15–20 frames** | Leaves lots of room to work |
| Heavy | ~75K | **40–50 frames** | Video is the main subject |
| Absolute ceiling | ~150K | **~90–100 frames** | Risky — little room left |

**Rule of thumb:** keep it under ~20 frames per request for smooth sessions,
~40–50 if the video is the whole point. Feed fewer at a time and let Claude ask
for more.

## How short does the video have to be?

No hard limit — it all runs locally. What matters is how densely you sample into
your frame budget:

| Sampling | ~20-frame budget | ~50-frame budget |
|---|---|---|
| 1 frame / second | ~20-second clip | ~50-second clip |
| 1 frame / 5 seconds | ~1.5-minute clip | ~4-minute clip |
| 1 frame / 15 seconds | ~5-minute clip | ~12-minute clip |

For a UI walkthrough or bug repro, **10–60 seconds at 1 fps** is the sweet spot.
For a long recording, switch to **Fixed count** and let the tool spread frames
evenly.

## Getting frames into Claude Code

1. **Download all as .zip** → unzip into your project → `@frames/frame_003_t00-05-000.jpg`
   in a session, or `claude "review the screenshots in ./frames"`.
2. **Copy** a single frame and paste it into the prompt.

Frames are named `frame_<index>_t<mm-ss-ms>.jpg` so ordering and timing stay
obvious.

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
```

## Deploy to Vercel

Push this repo to GitHub and import it at [vercel.com/new](https://vercel.com/new)
— it auto-detects Next.js, no configuration needed. Or:

```bash
npm i -g vercel
vercel
```

## Notes & limits

- Decoding uses the browser's video engine, so standard **MP4 (H.264)** and
  **WebM** always work. Some HEVC/H.265 `.mov` files won't decode — re-export as
  MP4 if a video refuses to load.
- 4K videos extract fine but each frame is larger; keep the long edge at 1568 px
  so Claude doesn't downscale (and charge you) for detail it discards.
- No server, no upload, works offline once loaded.

## Stack

Next.js (App Router) + TypeScript. All extraction is client-side via a
`<video>` element and `<canvas>`; the zip writer is hand-rolled (`lib/zip.ts`),
so there are **zero runtime dependencies** beyond React/Next.
