# Sportcom

A small browser-based, low-poly tennis practice prototype. Move the mouse to position an inertial racket, intercept automatically fed balls, and send them back across the court.

This is an early experiment in mouse-driven sports controls, not a realistic tennis simulator or a complete multi-sport platform. There is no opponent or replay.

## Requirements

- Node.js 20.19+ or 22.12+ and npm, as required by Vite 7.
- A desktop browser with WebGL2 support.
- A mouse. The interface adapts to narrow screens, but touch gameplay is not a target.

## Run locally

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

The development and preview scripts bind to `0.0.0.0`, making the server accessible on the local network. To restrict access to this computer:

```sh
npm run dev -- --host 127.0.0.1
```

## Controls

| Input | Action |
| --- | --- |
| Mouse left / right | Move the racket horizontally |
| Mouse up / down | Change racket height |
| Space or Start / Pause | Toggle the simulation |
| R or Reset | Clear the session and pause |
| View selector | Switch between behind-court and side cameras |

Place the racket in the incoming ball's path. Contact sends the ball back automatically; mouse-driven racket velocity influences the return. This prototype does not require a forward swing gesture. Leaving the browser tab pauses play.

## What works

- Procedural low-poly court, net, ball, and racket, rendered with Three.js.
- Damped-spring racket movement with lag and momentum.
- Automatic feeds, forgiving swept racket-plane contact, and net-height collision.
- Approximate gravity, speed-dependent drag, bounce restitution, friction, and one-axis spin.
- Contact count and current/best contact streak, not tennis match scores.
- Start/pause, reset, two camera views, and a WebGL failure message.
- A fixed `1/120`-second simulation step with visual interpolation between simulation states.

## Known limitations

- No opponent, AI, difficulty levels, multiplayer, or replay. These are intentionally outside the current scope.
- No official tennis scoring, serves, sets, service-box checks, or line judging. Contact counts even if the return later goes out.
- Physics coefficients are approximate and uncalibrated. The ball and contact area are enlarged for easier play.
- The racket stays at a fixed court depth. There is no racket orientation, forward/back swing, device calibration, or complete gesture-to-3D translation engine.
- Pointer events update the latest target position; input is not timestamped or resampled into 120 Hz samples.
- A 120 Hz simulation step does not guarantee 120 Hz mouse input or rendering. Long frame stalls discard elapsed time after the catch-up cap; hidden tabs pause.
- No measured latency/frame-pacing guarantees, saved sessions, accounts, or reusable multi-sport framework.

## Development

```sh
npm test
npm run build
npm run preview
```

`npm test` uses Node's built-in test runner. `npm run build` writes static production files to `dist/`. Deploy that directory with a static file host; `npm run preview` is for local build inspection, not production hosting.

### Verification performed

- Four automated tests passed: bounded inertial input and fixed ticks; playable default feed and refeed; gravity/drag/spin; contact/bounce/net handling and long-run finite state.
- Production build passed.
- Browser checks confirmed mouse movement, a successful hit, start/pause, reset, keyboard shortcuts, and camera switching. A fresh final load had no runtime errors.
- At 390 × 844, the interface had no horizontal overflow or telemetry/control overlap; controls were at least 44px high.
- Accessibility scan found no WCAG A/AA violations, with canvas-backed contrast requiring manual review. This is not an accessibility certification.

Physical mouse latency, sustained frame pacing across hardware, and realistic ball-flight accuracy have not been validated.

## Project layout

```text
src/
  engine.js          Practice simulation, independent of rendering
  main.js            Three.js scene, input, controls, and animation loop
  style.css          Responsive interface
tests/
  engine.test.js     Simulation checks
sports-assets/
  README.md          Supplied asset inventory and licensing status
  manifest.json      Paths, groups, sizes, hashes, and PNG dimensions
  ...                Original images, previews, prompt notes, and archives
index.html           Application entry point
```

## Supplied assets

The supplied files in [`sports-assets/`](sports-assets/README.md) are cataloged but not used by the game. Original filenames and archive contents are preserved. The manifest inventories 40 files with SHA-256 checksums; archives have not been unpacked or reviewed.

These files are images and archives, not verified game-ready 3D models. The repository owner created them and has made them available under the MIT license.

## License

Project source code, documentation, and owner-created assets are available under the [MIT License](LICENSE). Third-party dependencies retain their respective licenses.
