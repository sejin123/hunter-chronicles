import assert from 'node:assert/strict';
import { Run } from '../dist/engine.js';

const STEP = 1 / 60;

function wait(run, seconds) {
  for (let frame = 0; frame < Math.round(seconds / STEP); frame++) run.step(STEP);
}

function trainingEnemy(run, x, y) {
  const enemy = run.spawnEnemy('knight', { x, y });
  enemy.hp = enemy.maxHp = 1_000;
  enemy.speed = 0;
  return enemy;
}

{
  const run = new Run({ hunter: 'jongin', chapter: 1, seed: 37 });
  run.spawnClock = Infinity;
  assert.equal(run.player.resourceName, '마력');
  assert.equal(run.player.resource, 100);
  assert.equal(run.action('skill'), true);
  assert.equal(run.player.resource, 60);
  wait(run, 1);
  assert(Math.abs(run.player.resource - 76) < 1e-6);
  assert.equal(run.objective.secondaryProgress, 0, 'An empty cast never counts as a burn burst.');
  wait(run, 2);
  assert.equal(run.player.resource, 100);
}

{
  const run = new Run({ hunter: 'jongin', chapter: 1, seed: 37 });
  run.spawnClock = Infinity;
  run.player.x = 540;
  run.player.y = 180;
  const target = trainingEnemy(run, 550, 310);
  wait(run, 2.6);
  assert.equal(target.burnStacks, 3, 'Auto attacks stack burn to the cap.');
  run.player.x = 100;
  const hp = target.hp;
  wait(run, .75);
  assert(target.hp < hp, 'A target takes burn damage even after moving out of attack range.');
  wait(run, 4);
  assert.equal(target.burnStacks, 0, 'Burn expires without another hit.');
}

{
  const run = new Run({ hunter: 'jongin', chapter: 1, seed: 37 });
  run.spawnClock = Infinity;
  Object.assign(run.player, { x: 300, y: 270, facingX: 1, facingY: 0 });
  const source = trainingEnemy(run, 540, 270);
  const relay = trainingEnemy(run, 630, 270);
  const endpoint = trainingEnemy(run, 720, 270);
  const far = trainingEnemy(run, 825, 270);
  run.applyBurn(source);
  run.applyBurn(source);
  run.applyBurn(relay);
  assert.equal(run.action('skill'), true);
  assert(source.hp < relay.hp && relay.hp < endpoint.hp, 'Initial and relay bursts scale with consumed stacks.');
  assert(endpoint.hp < far.hp, 'A burned relay reaches beyond the initial cast, while an unburned target cannot relay.');
  assert.equal(source.burnStacks, 0);
  assert.equal(relay.burnStacks, 0);
  run.step(STEP);
  assert.equal(run.objective.secondaryProgress, 1, 'A real burn burst satisfies the opening trial requirement.');
}

console.log('Jongin mana, stacking, damage over time, expiry, chain and trial checks passed.');
