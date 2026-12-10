import * as THREE from 'three';
import { DT, createGame, step, getFrame } from './engine.js';

const $ = (id) => document.getElementById(id);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function main() {
  const fatal = () => {
    $('gl-error').hidden = false;
    $('overlay').hidden = true;
    const hud = $('hud');
    hud.classList.add('dead');
    for (const id of ['btn-run', 'btn-reset', 'sel-view']) $(id).disabled = true;
  };

  // renderer guard: modern Three needs WebGL2, so guard creation itself
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true });
    if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 required');
  } catch {
    fatal();
    return;
  }
  const canvas = renderer.domElement;

  const X_RANGE = 5, Y_MIN = 0.45, Y_MAX = 2.8;

  const app = {
    game: createGame(),
    running: false,
    acc: 0,
    input: { x: 0, y: 1.6 },
    prev: null, curr: null,
    view: 'behind',
  };
  app.prev = app.curr = getFrame(app.game);

  // ---------- renderer / scene ----------
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xefe9d6);
  scene.fog = new THREE.Fog(0xefe9d6, 34, 72);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
  const VIEWS = {
    behind: { pos: new THREE.Vector3(0, 7.2, 16.8), look: new THREE.Vector3(0, 1.1, -3) },
    side: { pos: new THREE.Vector3(14.5, 8.5, 0), look: new THREE.Vector3(0, 1.0, 0) },
  };
  const camPos = VIEWS.behind.pos.clone();
  const camLook = VIEWS.behind.look.clone();
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  scene.add(new THREE.HemisphereLight(0xfff7e0, 0x8a8f6a, 1.05));
  const sun = new THREE.DirectionalLight(0xfff2cc, 1.6);
  sun.position.set(10, 18, 8);
  scene.add(sun);

  // ---------- low poly court ----------
  const mat = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, flatShading: true, ...extra });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), mat(0xe7dfc8));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // olive court slab (apron included)
  const court = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.1, 26.2), mat(0x76814b));
  court.position.y = -0.05 + 0.006;
  scene.add(court);

  const addLine = (w, d, x, z) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), mat(0xf2eddc));
    line.position.set(x, 0.02, z);
    scene.add(line);
  };
  addLine(0.09, 23.77, -4.115, 0);           // sidelines
  addLine(0.09, 23.77, 4.115, 0);
  addLine(8.23, 0.09, 0, -11.885);           // baselines
  addLine(8.23, 0.09, 0, 11.885);
  addLine(8.23, 0.09, 0, -6.4);              // service lines
  addLine(8.23, 0.09, 0, 6.4);
  addLine(0.09, 12.8, 0, 0);                 // center service line
  addLine(0.3, 0.09, 0, 11.885);             // center mark

  // net
  const netGroup = new THREE.Group();
  const netMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(9.4, 0.914),
    new THREE.MeshStandardMaterial({ color: 0x2e3327, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  netMesh.position.y = 0.457;
  netGroup.add(netMesh);
  const band = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.07, 0.03), mat(0xf2eddc));
  band.position.y = 0.914;
  netGroup.add(band);
  for (const x of [-4.7, 4.7]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6), mat(0x3d4453));
    post.position.set(x, 0.52, 0);
    netGroup.add(post);
  }
  scene.add(netGroup);

  // ---------- actors ----------
  // ball
  const ballMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.11, 0),
    mat(0xdff24b, { emissive: 0x55621a, roughness: 0.6 })
  );
  scene.add(ballMesh);

  // blob shadow under ball
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 12),
    new THREE.MeshBasicMaterial({ color: 0x1d2214, transparent: true, opacity: 0.3, depthWrite: false })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.03;
  scene.add(shadowMesh);

  // player racket (driven by mouse)
  const racketGroup = new THREE.Group();
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 14), mat(0xdff24b));
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6), mat(0x3d4453));
  throat.position.y = -0.5;
  const stringsMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.29, 12),
    new THREE.MeshBasicMaterial({ color: 0xf2eddc, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  racketGroup.add(head, stringsMesh, throat);
  racketGroup.position.set(0, 1.6, 9.7);
  scene.add(racketGroup);

  // ---------- input ----------
  const onPointer = (e) => {
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;   // -1..1
    const ny = (e.clientY - r.top) / r.height;             // 0..1 top..bottom
    app.input.x = clamp(nx * X_RANGE, -X_RANGE, X_RANGE);
    app.input.y = clamp(Y_MAX - ny * (Y_MAX - Y_MIN), Y_MIN, Y_MAX);
  };
  window.addEventListener('pointermove', onPointer);

  // ---------- ui wiring ----------
  const el = {
    speed: $('t-speed'), rally: $('t-rally'), best: $('t-best'),
    hits: $('t-hits'), status: $('t-status'),
    btnRun: $('btn-run'), btnReset: $('btn-reset'),
    selView: $('sel-view'),
    overlay: $('overlay'), overlayTitle: $('overlay-title'), overlaySub: $('overlay-sub'),
  };

  function setRunning(run) {
    app.running = run;
    el.btnRun.textContent = run ? 'Pause' : 'Start';
    el.overlayTitle.textContent = run ? '' : 'Paused';
    el.overlaySub.innerHTML = run ? '' : 'Press <b>Space</b> or click Start to practice';
    el.overlay.hidden = run;
    if (run) app.acc = 0;
  }

  function newGame() {
    app.game = createGame();
    app.prev = app.curr = getFrame(app.game);
    app.acc = 0;
    setRunning(false);
    el.overlayTitle.textContent = 'Ready';
    el.overlaySub.innerHTML = 'Press <b>Space</b> or click Start to practice';
  }

  el.btnRun.addEventListener('click', () => setRunning(!app.running));
  el.btnReset.addEventListener('click', newGame);
  el.selView.addEventListener('change', () => { app.view = el.selView.value; });

  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT') return; // native control handles it
    if (e.repeat) return;
    if (e.code === 'Space') { e.preventDefault(); setRunning(!app.running); }
    if (e.code === 'KeyR') newGame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && app.running) setRunning(false); // explicit resume via Space/Start
  });

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- display transforms ----------
  function applyDisplay(b, r, tilt) {
    ballMesh.position.set(b.x, b.y, b.z);
    shadowMesh.position.set(b.x, 0.03, b.z);
    const h = clamp(1 - b.y / 7, 0.15, 1);
    shadowMesh.scale.setScalar(0.4 + h);
    shadowMesh.material.opacity = 0.32 * h;
    racketGroup.position.set(r.x, r.y, 9.7);
    racketGroup.rotation.z = tilt;
  }

  function mixSnap(a, b, t) {
    const m3 = (p, q) => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), z: lerp(p.z, q.z, t) });
    return { ball: m3(a.ball, b.ball), racket: m3(a.racket, b.racket) };
  }

  // ---------- hud ----------
  function updateHUD(snap, game) {
    const v = snap.ball;
    el.speed.textContent = Math.round(Math.hypot(v.vx, v.vy, v.vz) * 3.6);
    el.rally.textContent = game.rally;
    el.best.textContent = game.bestRally;
    el.hits.textContent = game.hits;
    el.status.textContent = game.status;
  }

  // ---------- debug api ----------
  window.tennisDebug = {
    DT,
    get game() { return app.game; },
    get state() { return app; },
    step: (input) => step(app.game, input),
    getFrame: () => getFrame(app.game),
    setView: (name) => { if (VIEWS[name]) { app.view = name; el.selView.value = name; } },
    notes: [
      'MVP practice court: mouse→racket only, no opponent, no scoring, no replay.',
      'Input sampled at render rate, applied per 120 Hz tick; not a measured-rate guarantee.',
      'Backlog clamped to 12 steps/frame; long stalls drop ticks.',
      'Blob shadow only; no racket shadow, no shadows from lights.',
      'Ball mesh rotation is cosmetic (velocity-based roll); spin field not visualized.',
      'Interpolation smoothing between last/current snapshots; frame hitches may still show.',
    ],
  };

  // ---------- loop ----------
  let last = performance.now();
  let renderDt = 1 / 60;

  function frame(now) {
    requestAnimationFrame(frame);
    renderDt = clamp((now - last) / 1000, 0, 0.25);
    last = now;

    // fixed-step simulation
    if (app.running) {
      app.acc += renderDt;
      let steps = 0;
      while (app.acc >= DT && steps < 12) {
        app.prev = app.curr;
        step(app.game, { x: app.input.x, y: app.input.y });
        app.curr = getFrame(app.game);
        app.acc -= DT;
        steps++;
      }
      if (steps === 12) app.acc = 0; // drop backlog after long stall
    }

    // interpolated display frame (snap on feed teleport: ball jumps across court)
    const jump = Math.hypot(
      app.curr.ball.x - app.prev.ball.x,
      app.curr.ball.y - app.prev.ball.y,
      app.curr.ball.z - app.prev.ball.z
    );
    const teleported = jump > 8;
    let disp;
    if (app.running && app.prev !== app.curr && !teleported) {
      disp = mixSnap(app.prev, app.curr, clamp(app.acc / DT, 0, 1));
    } else {
      disp = { ball: app.curr.ball, racket: app.curr.racket };
    }
    const tiltSrc = app.curr.racket;
    applyDisplay(disp.ball, disp.racket, -(tiltSrc.vx || 0) * 0.05);

    // cosmetic ball roll
    const bv = app.curr.ball;
    ballMesh.rotation.x += bv.vz * renderDt;
    ballMesh.rotation.z -= bv.vx * renderDt;

    // camera ease toward selected view
    const v = VIEWS[app.view];
    const k = 1 - Math.exp(-5 * renderDt);
    camPos.lerp(v.pos, k);
    camLook.lerp(v.look, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    renderer.render(scene, camera);
    updateHUD(app.curr, app.game);
  }
  requestAnimationFrame(frame);
}

main();
