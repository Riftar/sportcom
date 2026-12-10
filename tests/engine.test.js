import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, getFrame, DT } from '../src/engine.js';

test('fixed ticks, bounded inertial input, and safe invalid input', () => {
  const game = createGame();
  step(game, { x: 5, y: 2.8 });
  assert.ok(game.racket.x > 0 && game.racket.x < 5);
  for (let i = 1; i < 120; i++) step(game, { x: 100, y: 100 });
  assert.equal(game.tick, 120);
  assert.equal(game.tick * DT, 1);
  assert.ok(game.racket.x <= 5 && game.racket.y <= 2.8);
  step(game, { x: NaN, y: Infinity });
  assert.ok(Number.isFinite(game.racket.x + game.racket.y));
});

test('default feed can be intercepted without moving and another feed follows', () => {
  const game = createGame();
  for (let i = 0; i < 700; i++) step(game, { x: 0, y: 1.2 });
  assert.ok(game.hits >= 1);
  assert.ok(game.feeds >= 2);
});

test('flight applies gravity, drag, and approximate spin', () => {
  const plain = createGame();
  const spinning = createGame();
  spinning.ball.spin = 10;
  const before = plain.ball.vz;
  step(plain);
  step(spinning);
  assert.ok(plain.ball.vy < 4);
  assert.ok(plain.ball.vz < before);
  assert.ok(spinning.ball.vy < plain.ball.vy);
});

test('contact returns ball; gravity, bounce, net and refeed remain finite', () => {
  const game = createGame();
  Object.assign(game.ball, { x: 0, y: 1.2, z: 9.65, vx: 0, vy: 0, vz: 15 });
  step(game, { x: 0, y: 1.2 });
  assert.equal(game.hits, 1);
  assert.ok(game.ball.vz < 0);
  assert.equal(game.bestRally, 1);
  const frame = getFrame(game);
  frame.ball.x = 99;
  assert.notEqual(game.ball.x, 99);

  const bounce = createGame();
  Object.assign(bounce.ball, { x: 0, y: 0.121, z: 4, vx: 1, vy: -5, vz: 8 });
  step(bounce);
  assert.ok(bounce.ball.vy > 0);
  assert.ok(bounce.ball.vz < 8);

  const net = createGame();
  Object.assign(net.ball, { y: 0.5, z: -0.02, vy: 0, vz: 10 });
  step(net);
  assert.match(net.status, /Net/);

  const miss = createGame();
  Object.assign(miss.ball, { y: 4, z: 12.49, vz: 10 });
  step(miss);
  assert.match(miss.status, /Missed/);
  for (let i = 0; i < 100; i++) step(miss);
  assert.ok(miss.feeds >= 2);
  for (let i = 0; i < 5000; i++) step(game, { x: Math.sin(i / 80) * 4, y: 1.5 });
  assert.ok(Object.values(game.ball).every(Number.isFinite));
});
