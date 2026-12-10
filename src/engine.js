export const DT = 1 / 120;
const RADIUS = 0.12;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

function feed(game) {
  const x = Math.sin(game.feeds * 1.7) * 2.4;
  game.feeds++;
  game.ball = { x, y: 2.4, z: -7, vx: 0, vy: 4, vz: 10, spin: 0 };
  game.returned = false;
  game.bounces = 0;
  game.wait = 0;
  game.status = 'Incoming ball';
}

export function createGame() {
  const game = {
    tick: 0,
    racket: { x: 0, y: 1.2, z: 9.7, vx: 0, vy: 0 },
    ball: null,
    rally: 0,
    bestRally: 0,
    hits: 0,
    feeds: 0,
    returned: false,
    bounces: 0,
    wait: 0,
    status: 'Ready',
  };
  feed(game);
  return game;
}

function finish(game, message, missed = false) {
  game.status = message;
  game.wait = 0.7;
  if (missed) game.rally = 0;
}

export function step(game, input = {}) {
  game.tick++;
  const racket = game.racket;
  const tx = Number.isFinite(input.x) ? clamp(input.x, -5, 5) : racket.x;
  const ty = Number.isFinite(input.y) ? clamp(input.y, 0.45, 2.8) : racket.y;
  racket.vx += ((tx - racket.x) * 180 - racket.vx * 22) * DT;
  racket.vy += ((ty - racket.y) * 180 - racket.vy * 22) * DT;
  racket.x = clamp(racket.x + racket.vx * DT, -5, 5);
  racket.y = clamp(racket.y + racket.vy * DT, 0.45, 2.8);
  if (game.wait > 0) {
    game.wait -= DT;
    if (game.wait <= 0) feed(game);
    return game;
  }

  const ball = game.ball;
  const oldZ = ball.z;
  const oldY = ball.y;
  const oldX = ball.x;
  const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
  // ponytail: approximate drag and one-axis spin; use calibrated coefficients for simulation-grade flight.
  ball.vx -= 0.006 * speed * ball.vx * DT;
  ball.vy += (-9.81 - 0.006 * speed * ball.vy - ball.spin * ball.vz * 0.015) * DT;
  ball.vz -= 0.006 * speed * ball.vz * DT;
  ball.spin *= Math.exp(-0.25 * DT);
  ball.x += ball.vx * DT;
  ball.y += ball.vy * DT;
  ball.z += ball.vz * DT;

  if (!game.returned && oldZ <= racket.z && ball.z >= racket.z) {
    const fraction = (racket.z - oldZ) / (ball.z - oldZ);
    const hitX = oldX + (ball.x - oldX) * fraction;
    const hitY = oldY + (ball.y - oldY) * fraction;
    // ponytail: forgiving swept contact plane; add racket orientation and continuous shape collision for full tennis.
    if (Math.abs(hitX - racket.x) < 0.8 && Math.abs(hitY - racket.y) < 0.85) {
      ball.z = racket.z - 0.15;
      ball.vz = -clamp(14 + Math.hypot(racket.vx, racket.vy) * 0.5, 14, 23);
      ball.vx = clamp(racket.vx * 0.5 + (hitX - racket.x) * 3, -6, 6);
      ball.vy = clamp(6.5 + racket.vy * 0.3, 3.5, 10);
      ball.spin = clamp(racket.vy * 2, -20, 20);
      game.returned = true;
      game.bounces = 0;
      game.hits++;
      game.rally++;
      game.bestRally = Math.max(game.bestRally, game.rally);
      game.status = 'Good contact';
    }
  }

  if (oldZ * ball.z <= 0 && oldZ !== ball.z) {
    const crossingY = oldY + (ball.y - oldY) * (-oldZ / (ball.z - oldZ));
    if (crossingY < 0.914 + RADIUS) {
      ball.z = oldZ < 0 ? -0.15 : 0.15;
      ball.vz *= -0.2;
      finish(game, 'Net. Next feed.', true);
      return game;
    }
  }
  if (ball.y < RADIUS && ball.vy < 0) {
    ball.y = RADIUS;
    ball.vy *= -0.73;
    ball.vx *= 0.86;
    ball.vz *= 0.92;
    game.bounces++;
  }
  if (ball.z > 12.5) finish(game, 'Missed. Next feed.', true);
  else if (ball.z < -12.5 || Math.abs(ball.x) > 8 || game.bounces > 3) {
    finish(game, game.returned ? 'Next feed.' : 'Missed. Next feed.', !game.returned);
  }
  return game;
}

export function getFrame(game) {
  return {
    tick: game.tick,
    ball: { ...game.ball },
    racket: { ...game.racket },
    rally: game.rally,
    bestRally: game.bestRally,
    hits: game.hits,
    status: game.status,
  };
}
