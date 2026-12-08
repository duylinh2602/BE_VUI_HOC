import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { TraceableCharacter, TracePoint } from '../src/core/types.ts';
import { TRACEABLE_DIGITS, TRACEABLE_LETTERS } from '../src/data/alphabet.ts';
import {
  advanceTraceValidation,
  clientToNormalized,
  createTraceValidationState,
} from '../src/modules/alphabet/strokeValidator.ts';

function tracePolyline(
  state: ReturnType<typeof createTraceValidationState>,
  points: ReadonlyArray<TracePoint>,
) {
  let curr = state;
  let lastCompletedStroke = false;
  let lastCompletedChar = false;
  for (let i = 0; i < points.length; i += 1) {
    const prevPt = i === 0 ? points[0] : points[i - 1];
    const res = advanceTraceValidation(curr, prevPt, points[i]);
    curr = res.nextState;
    lastCompletedStroke = res.strokeCompleted || lastCompletedStroke;
    lastCompletedChar = res.characterCompleted || lastCompletedChar;
  }
  return { state: curr, strokeCompleted: lastCompletedStroke, characterCompleted: lastCompletedChar };
}

// TC1: Letter 'A' without horizontal bar -> ~73% progress, NOT completed
const letterA = TRACEABLE_LETTERS.find((c) => c.id === 'a');
assert.ok(letterA, 'Letter A must exist');
assert.equal(letterA.strokes.length, 3);

let stateA = createTraceValidationState(letterA.strokes);
// Try tracing Stroke 3 (crossbar) FIRST while Stroke 1 is locked -> Stroke 1 & Stroke 3 must NOT complete
stateA = tracePolyline(stateA, letterA.strokes[2].points).state;
assert.equal(stateA.activeStrokeIndex, 0, 'Guided lock must keep activeStrokeIndex at 0');
assert.equal(stateA.strokes[2].completed, false, 'Stroke 3 must remain uncompleted when locked');

// Also verify non-intersecting out-of-order stroke on 'T' gives 0%
const letterT = TRACEABLE_LETTERS.find((c) => c.id === 't');
assert.ok(letterT);
const stateT = tracePolyline(createTraceValidationState(letterT.strokes), [[50, 50], [50, 84]]).state;
assert.equal(stateT.progressPercent, 0, 'Guided lock must give 0% for non-intersecting locked stroke');

// Reset A and trace Stroke 1 & Stroke 2 (left and right legs), skip Stroke 3 (crossbar)
stateA = createTraceValidationState(letterA.strokes);
stateA = tracePolyline(stateA, letterA.strokes[0].points).state;
assert.equal(stateA.activeStrokeIndex, 1);
stateA = tracePolyline(stateA, letterA.strokes[1].points).state;
assert.equal(stateA.activeStrokeIndex, 2);
assert.equal(stateA.completedAll, false, 'TC1: Letter A without crossbar must NOT complete');
assert.ok(
  stateA.progressPercent >= 65 && stateA.progressPercent <= 78,
  `TC1: Expected ~70% progress without crossbar, got ${stateA.progressPercent}%`,
);
console.log(`PASS TC1: Letter A without crossbar -> ${stateA.progressPercent}% (completedAll=${stateA.completedAll})`);

// TC1b: Half-stroke backtracking must NOT pass a stroke
let halfState = createTraceValidationState(letterA.strokes);
halfState = tracePolyline(halfState, [[50, 18], [35, 51], [50, 18]]).state;
assert.equal(halfState.activeStrokeIndex, 0, 'Half-stroke without end anchor must stay locked');

// TC2: Letter 'Â' with A body complete, skipping '^' -> ~80% progress, NOT completed; then trace '^' -> 100% + 'letters/aa'
const letterAA = TRACEABLE_LETTERS.find((c) => c.id === 'aa');
assert.ok(letterAA, 'Letter Â must exist');
assert.equal(letterAA.strokes.length, 4);
assert.equal(letterAA.audioKey, 'letters/aa');

let stateAA = createTraceValidationState(letterAA.strokes);
stateAA = tracePolyline(stateAA, letterAA.strokes[0].points).state;
stateAA = tracePolyline(stateAA, letterAA.strokes[1].points).state;
stateAA = tracePolyline(stateAA, letterAA.strokes[2].points).state;
assert.equal(stateAA.activeStrokeIndex, 3);
assert.equal(stateAA.completedAll, false, 'TC2: Letter Â without ^ must NOT complete');
assert.ok(
  stateAA.progressPercent >= 75 && stateAA.progressPercent <= 85,
  `TC2: Expected ~80% progress without ^, got ${stateAA.progressPercent}%`,
);
console.log(`PASS TC2 (before ^): Letter Â -> ${stateAA.progressPercent}% (completedAll=${stateAA.completedAll})`);

const finalAA = tracePolyline(stateAA, letterAA.strokes[3].points);
assert.equal(finalAA.characterCompleted, true, 'TC2: Tracing ^ must complete Â');
assert.equal(finalAA.state.completedAll, true);
assert.equal(finalAA.state.progressPercent, 100);
console.log(`PASS TC2 (after ^): Letter Â -> ${finalAA.state.progressPercent}% (audioKey=${letterAA.audioKey})`);

// TC3: Landscape phone square canvas coordinate transform
const landscapeRect = { left: 220, top: 48, width: 240, height: 240 };
const centerNorm = clientToNormalized(340, 168, landscapeRect);
assert.deepEqual(centerNorm, [50, 50], 'TC3: Center point must map to [50, 50]');
const topLeftNorm = clientToNormalized(220, 48, landscapeRect);
assert.deepEqual(topLeftNorm, [0, 0]);
const bottomRightNorm = clientToNormalized(460, 288, landscapeRect);
assert.deepEqual(bottomRightNorm, [100, 100]);
console.log('PASS TC3: Landscape rotated phone coordinate mapping verified');

// Verify all 29 letters + 10 digits complete sequentially and have real audio keys
const manifestText = readFileSync(resolve('src/data/audioManifest.ts'), 'utf-8');
const allChars: TraceableCharacter[] = [...TRACEABLE_LETTERS, ...TRACEABLE_DIGITS];
assert.equal(TRACEABLE_LETTERS.length, 29, 'Must have 29 Vietnamese letters');
assert.equal(TRACEABLE_DIGITS.length, 10, 'Must have 10 digits (0-9)');

for (const ch of allChars) {
  assert.ok(
    manifestText.includes(`'${ch.audioKey}'`),
    `Missing audio key in manifest: ${ch.audioKey}`,
  );
  let st = createTraceValidationState(ch.strokes);
  for (const stroke of ch.strokes) {
    st = tracePolyline(st, stroke.points).state;
  }
  assert.equal(st.completedAll, true, `Character ${ch.label} (${ch.id}) failed full sequential trace`);
  assert.equal(st.progressPercent, 100, `Character ${ch.label} did not reach 100%`);
}

console.log(`PASS ALL ${allChars.length} CHARACTERS (29 letters + 10 digits) sequential validation & audio manifest check!`);
