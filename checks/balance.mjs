import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { Run } from "../dist/engine.js";

const HUNTER = "jinwoo";
const CHAPTER = 1;
const VALUE_KEY = "bossDamage";
const BASELINE = 1;
const CANDIDATE = 1.2;
const SELECTED = CANDIDATE;
const SEEDS = [37, 43, 79, 113, 173, 229, 311, 433, 577, 701];
const STEP = 1 / 30;
const TIMEOUT_SECONDS = 360;

function direction(from, to) {
    const x = to.x - from.x;
    const y = to.y - from.y;
    const distance = Math.hypot(x, y);
    return distance ? { x: x / distance, y: y / distance, distance } : { x: 0, y: 0, distance };
}

function closest(locus, entities) {
    return entities.reduce((nearest, entity) => {
        if (entity.hp <= 0 || !Number.isFinite(entity.x + entity.y)) return nearest;
        const vector = direction(locus, entity);
        return vector.distance < nearest.distance ? vector : nearest;
    }, { x: 0, y: 0, distance: Infinity });
}

function command(run, frame) {
    const player = run.player;
    const objective = run.objective;
    const towardGoal = objective?.active ? direction(player, objective) : null;
    const enemy = closest(player, run.enemies);
    const nearGoal = towardGoal && towardGoal.distance <= Math.max(10, objective.r || 0) * 0.65;
    const chasingGoal = towardGoal && !nearGoal;
    let movement = { x: 0, y: 0 };
    if (chasingGoal) {
        movement = towardGoal;
    } else if (!towardGoal && enemy.distance < Infinity) {
        if (enemy.distance > 108) {
            movement = enemy;
        } else if (enemy.distance < 43) {
            movement = { x: -enemy.x, y: -enemy.y };
        } else {
            const clockwise = Math.floor(frame / 105) % 2 ? -1 : 1;
            movement = { x: enemy.y * clockwise, y: -enemy.x * clockwise };
        }
    }
    return {
        x: movement.x,
        y: movement.y,
        dodge: frame % 39 === 0 && enemy.distance < 65,
        skill: frame % 12 === 0 && enemy.distance < 150,
        interact: nearGoal && frame % 9 === 0,
    };
}

function runTrial(seed, value, variant) {
    let elapsed = 0;
    const events = [];
    const run = new Run({
        hunter: HUNTER,
        chapter: CHAPTER,
        seed,
        profile: {},
        difficulty: { [VALUE_KEY]: value },
        onEvent: event => events.push(event),
    });
    assert.equal(run.chapter, CHAPTER, "The harness must run the campaign chapter.");
    assert.equal(run.bossDamage, value, "The engine must accept the tested multiplier.");
    let frames = 0;
    let wallContactFrames = 0;
    while (!run.result && elapsed < TIMEOUT_SECONDS) {
        if (run.choices?.length) run.choose(0);
        run.step(STEP, command(run, frames));
        const { x, y, r } = run.player;
        if (Math.min(x, y, run.width - x, run.height - y) <= r + 1) wallContactFrames += 1;
        frames += 1;
        elapsed = frames * STEP;
    }
    const result = run.result ?? null;
    const status = run.status;
    const win = Boolean(result?.win ?? result?.won ?? (status === "victory" || status === "won"));
    const outcome = win ? "win" : (result || run.player.hp <= 0) ? "loss" : "timeout";
    const failure = outcome === "win" ? null : outcome === "timeout" ? "time_limit" :
        result?.reason ?? result?.cause ?? (run.player.hp <= 0 ? "hp_depleted" : "loss_unclassified");
    const damageEvents = events.filter(event => event.type === "hurt");
    return {
        seed, variant, value, outcome, failure,
        seconds: Number(elapsed.toFixed(3)),
        ticks: frames,
        wallContactFrames,
        status, result,
        hp: Number(run.player.hp.toFixed(2)),
        damageEvents: damageEvents.length,
        totalDamage: Number(run.damageTaken.toFixed(2)),
        lastDamageAtSeconds: damageEvents.length ? Number(damageEvents.at(-1).time.toFixed(3)) : null,
        events,
    };
}

function summarize(rows) {
    const mean = values => Number((values.reduce((sum, n) => sum + n, 0) / values.length).toFixed(2));
    const wins = rows.filter(row => row.outcome === "win");
    const losses = rows.filter(row => row.outcome === "loss");
    const failureReasons = {};
    const ranks = {};
    for (const row of rows) {
        if (row.failure) failureReasons[row.failure] = (failureReasons[row.failure] ?? 0) + 1;
        if (row.result?.rank) ranks[row.result.rank] = (ranks[row.result.rank] ?? 0) + 1;
    }
    return {
        trials: rows.length,
        wins: wins.length,
        losses: losses.length,
        timeouts: rows.length - wins.length - losses.length,
        winRate: wins.length / rows.length,
        meanSeconds: mean(rows.map(row => row.seconds)),
        meanWinSeconds: wins.length ? mean(wins.map(row => row.seconds)) : null,
        meanLossSeconds: losses.length ? mean(losses.map(row => row.seconds)) : null,
        meanDamage: mean(rows.map(row => row.totalDamage)),
        meanEndHP: mean(rows.map(row => row.hp)),
        lowestEndHP: Math.min(...rows.map(row => row.hp)),
        wallContactFrames: rows.reduce((count, row) => count + row.wallContactFrames, 0),
        ranks,
        failureReasons,
    };
}

const rows = SEEDS.flatMap(seed => [runTrial(seed, BASELINE, "baseline"), runTrial(seed, CANDIDATE, "candidate")]);
const baseline = summarize(rows.filter(row => row.variant === "baseline"));
const candidate = summarize(rows.filter(row => row.variant === "candidate"));
const lossToWin = [];
const winToLoss = [];
for (let i = 0; i < rows.length; i += 2) {
    const [a, b] = rows.slice(i, i + 2);
    assert.equal(a.seed, b.seed);
    if (a.outcome === "loss" && b.outcome === "win") lossToWin.push(a.seed);
    if (a.outcome === "win" && b.outcome === "loss") winToLoss.push(a.seed);
}
const defaultRun = new Run({ hunter: HUNTER, chapter: CHAPTER, seed: SEEDS[0] });
const otherChapterRun = new Run({ hunter: HUNTER, chapter: CHAPTER + 1, seed: SEEDS[0] });
assert.equal(defaultRun.bossDamage, SELECTED, "The live opening chapter must use the selected multiplier.");
assert.equal(otherChapterRun.bossDamage, BASELINE, "The adjacent chapter must keep its original multiplier.");
assert.equal(candidate.wins, baseline.wins);
assert.equal(winToLoss.length, 0);
assert(candidate.meanEndHP >= 60);

const evidence = {
    method: {
        hunter: HUNTER, chapter: CHAPTER, title: "이중 던전", seeds: SEEDS,
        profile: "Empty profile. No saved stat boosts or shadow unlocks.",
        inputSamplesPerSecond: 1 / STEP,
        simulationTimeoutSeconds: TIMEOUT_SECONDS,
        pairedPolicy: "Each pair uses the same deterministic state-based policy. Different outcomes can lead the policy to different moves.",
        policy: "Move toward active interactions. Otherwise approach, retreat or circle the closest living enemy at fixed distance thresholds. Request dodge and skill on fixed tick schedules. Always select the first offered upgrade.",
        limits: [
            "Automated, deterministic play rather than human playtesting.",
            "One character, one chapter, 10 paired seeds, one policy. No claims about human difficulty or the other chapters.",
            "Simulated elapsed time, including the terminal tick, excludes time spent viewing menus.",
        ],
    },
    change: {
        parameter: VALUE_KEY, baseline: BASELINE, candidate: CANDIDATE, selected: SELECTED,
        appliedScope: "성진우 캠페인 1장 이중 던전. Other chapters retain 1.00.",
        verifiedDefaults: { testedChapter: defaultRun.bossDamage, adjacentChapter: otherChapterRun.bossDamage },
        decisionRule: "Retain all baseline clears and a mean ending HP of at least 60 with an empty profile.",
        rationale: "The selected setting raised average damage while retaining every paired clear and leaving enough sample HP for an opening stage. Neither setting produced a loss.",
    },
    summary: { baseline, candidate, lossToWin, winToLoss },
    runs: rows,
};
const output = process.env.BALANCE_OUTPUT
    ? new URL(process.env.BALANCE_OUTPUT, `file://${process.cwd()}/`)
    : new URL("../dist/evidence/balance.json", import.meta.url);
await mkdir(new URL("./", output), { recursive: true });
await writeFile(output, JSON.stringify(evidence, null, 2) + "\n");
console.log(JSON.stringify(evidence.summary, null, 2));
