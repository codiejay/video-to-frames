import Extractor from "@/components/Extractor";

export default function Home() {
  return (
    <main className="wrap">
      <div className="header">
        <div className="badge">
          <span className="dot" /> 100% in your browser · nothing uploaded
        </div>
        <h1>Video → Frames</h1>
        <p>
          Drop in a video and get every frame as a screenshot you can download
          or copy one by one. Built for handing footage to Claude Code (and
          other vision models) that only accept images, not video.
        </p>
      </div>

      <Extractor />

      <section className="info">
        <h2>How many frames can I realistically feed Claude Code?</h2>
        <p className="note">
          Claude reads each image as tokens, roughly{" "}
          <code>(width × height) / 750</code>. A frame downscaled to the{" "}
          <strong>1568&nbsp;px</strong> &ldquo;sweet spot&rdquo; costs about{" "}
          <strong>1,100–1,600 tokens</strong>. A standard Claude Code session is
          a <strong>200,000-token</strong> context that also has to hold your
          prompt, the model&rsquo;s replies, and any code it reads. So images
          should only take a slice of it.
        </p>

        <table>
          <thead>
            <tr>
              <th>Budget for frames</th>
              <th>≈ tokens</th>
              <th>Frames @ 1568px (~1.5k each)</th>
              <th>Good for</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Comfortable</td>
              <td>~30K</td>
              <td>
                <strong>15–20 frames</strong>
              </td>
              <td>Leaves lots of room to actually work</td>
            </tr>
            <tr>
              <td>Heavy</td>
              <td>~75K</td>
              <td>
                <strong>40–50 frames</strong>
              </td>
              <td>Video is the main subject of the session</td>
            </tr>
            <tr>
              <td>Absolute ceiling</td>
              <td>~150K</td>
              <td>
                <strong>~90–100 frames</strong>
              </td>
              <td>Risky — little context left for anything else</td>
            </tr>
          </tbody>
        </table>

        <p className="note" style={{ marginTop: 14 }}>
          Practical rule of thumb: <strong>keep it under ~20 frames</strong> per
          request for smooth sessions, ~40–50 if the video is the whole point.
          Paste in fewer at a time and let Claude ask for more, rather than
          dumping 100 at once.
        </p>

        <h2 style={{ marginTop: 32 }}>How short does the video have to be?</h2>
        <p className="note">
          There&rsquo;s <strong>no hard length limit</strong> — everything runs
          locally, so the tool will happily chew through a 30-minute file. The
          limit is how densely you sample it into your frame budget:
        </p>
        <table>
          <thead>
            <tr>
              <th>Sampling</th>
              <th>~20-frame budget covers</th>
              <th>~50-frame budget covers</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1 frame / second</td>
              <td>a ~20-second clip</td>
              <td>a ~50-second clip</td>
            </tr>
            <tr>
              <td>1 frame / 5 seconds</td>
              <td>a ~1.5-minute clip</td>
              <td>a ~4-minute clip</td>
            </tr>
            <tr>
              <td>1 frame / 15 seconds</td>
              <td>a ~5-minute clip</td>
              <td>a ~12-minute clip</td>
            </tr>
          </tbody>
        </table>
        <p className="note" style={{ marginTop: 14 }}>
          For a UI walkthrough or bug repro, <strong>10–60 seconds at 1&nbsp;fps</strong>{" "}
          is the sweet spot. For a long recording, switch to{" "}
          <strong>Fixed count</strong> (e.g. 24 frames) and the tool spreads
          them evenly across the whole video.
        </p>

        <h2 style={{ marginTop: 32 }}>Getting frames into Claude Code</h2>
        <p className="note">
          Two easy paths:
          <br />
          1. <strong>Download all as .zip</strong>, unzip into your project, and
          reference the folder: <code>claude &quot;look at ./frames&quot;</code>{" "}
          or <code>@frames/frame_003_t00-05-000.jpg</code> inside a session.
          <br />
          2. <strong>Copy</strong> a single frame and paste it straight into the
          Claude Code prompt (or the Claude app). Frames are named with their
          index and timestamp so the order stays obvious.
        </p>

        <h2 style={{ marginTop: 32 }}>Notes &amp; limits</h2>
        <ul className="note">
          <li>
            Decoding uses your browser&rsquo;s video engine, so standard{" "}
            <strong>MP4 (H.264)</strong> and <strong>WebM</strong> always work.
            Exotic codecs (some HEVC/H.265 <code>.mov</code> files) may not
            decode — re-export as MP4 if a video refuses to load.
          </li>
          <li>
            Very large 4K videos extract fine but each frame is bigger; keep the
            long edge at 1568px so Claude doesn&rsquo;t downscale (and charge)
            for detail it discards anyway.
          </li>
          <li>
            Everything stays on your device — no server, no upload, works
            offline once loaded.
          </li>
        </ul>
      </section>

      <div className="foot">
        Video → Frames · runs entirely client-side · deploy your own on Vercel
      </div>
    </main>
  );
}
