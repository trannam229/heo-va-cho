// Pose detection (or hands, when loaded with ?hand) off the main thread, so the 3D scene never waits for it.
import { sign, count, own } from './signs.js'; import { Seeker, back, once } from './seek.js';
import { FilesetResolver, PoseLandmarker, HandLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs';
const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const HAND = new URLSearchParams(self.location.search).has('hand');
const HANDS = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const POSE = (k) => `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${k}/float16/1/pose_landmarker_${k}.task`;
// Two sizes of the same model. On a graphics chip `full` costs about as much as `lite`, and its worst misses are half as far off (test/track-bench.js); a phone, or a computer that turns out to be slow, gets `lite`.
const SLOW = 40, SLOW_FAST = 18; // ms for one picture, the median of 30: more than this twice running and `lite` takes over. In a sports game 60 coarser pictures beat 25 fine ones
let kind = /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) ? 'lite' : 'full', files, model, lm, hl, delegate = 'GPU', poses = 1, finder, seeker = new Seeker(), costs = [], slow = 0, fast = false, hurried = false; // hurried: `lite` only because of a sports game

// The library throws its WebAssembly factory away after one use, and a module is only ever loaded once: without this, neither a second model nor the CPU fallback could start.
// For the same reason two models must never be made at the same moment: they stand in line.
const rearm = async () => { self.ModuleFactory = (await import(files.wasmLoaderPath)).default; }; let line = Promise.resolve(); const alone = (make) => (line = line.then(make, make));
const create = (still = false) => alone(async () => { // still: for single pictures, to look at cut-outs with
  await rearm(); const n = still ? 2 : poses, m = await (HAND ? HandLandmarker : PoseLandmarker).createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate },
    runningMode: still ? 'IMAGE' : 'VIDEO',
    ...(HAND ? { numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 }
      : { numPoses: n, minPoseDetectionConfidence: 0.55, minPosePresenceConfidence: 0.55, minTrackingConfidence: 0.5 }),
  });
  if (!still && poses !== n) await m.setOptions({ numPoses: poses }); return m; // the number of players may have changed while the model was being made
});

async function fetchModel() {
  const res = await fetch(HAND ? HANDS : POSE(kind));
  if (!res.ok) throw new Error('model ' + res.status);
  const total = +res.headers.get('content-length') || 5777746, parts = [];
  let got = 0;
  for (const r = res.body.getReader(); ;) {
    const { done, value } = await r.read(); if (done) break;
    parts.push(value); got += value.length; postMessage({ progress: Math.min(1, got / total) });
  }
  model = new Uint8Array(await new Blob(parts).arrayBuffer());
}
async function init() {
  await fetchModel();
  files = await FilesetResolver.forVisionTasks(WASM, true);
  try { lm = await create(); } catch { delegate = 'CPU'; if (!HAND && kind === 'full') await lighter(); else lm = await create(); }
  try { lm.detectForVideo(new OffscreenCanvas(384, 288).transferToImageBitmap(), 1); } catch { /* warm-up only */ }
  postMessage({ ready: true, delegate, kind });
}
// Swaps `full` for `lite`, or back. The old model goes on until the new one is there. One swap after another: whichever was asked for last is the one that stays
let swaps = Promise.resolve(); const lighter = (to) => (swaps = swaps.catch(() => {}).then(() => swap(to)));
async function swap(to = 'lite') { kind = to; costs = []; await fetchModel(); const old = lm, seek = finder; finder = null; lm = await create(); old?.close(); seek?.close?.(); postMessage({ kind }); }
const find = () => { if (!finder) { finder = 'loading'; create(true).then((m) => (finder = m), (e) => { finder = 'none'; postMessage({ findError: String(e?.message || e) }); }); } }; // takes half a second, so it is asked for as soon as two or three play
// Players the model overlooks are searched for in cut-outs of the picture (js/seek.js).
async function seek(frame, people) {
  const a = frame.width / frame.height, boxes = seeker.plan(people, poses, a), seen = []; if (!boxes.length) return people;
  find(); if (!finder.detect) return people;
  for (const b of boxes) { const cut = await createImageBitmap(frame, Math.round(b.x * frame.width), Math.round(b.y * frame.height), Math.round(b.w * frame.width), Math.round(b.h * frame.height)); try { for (const p of finder.detect(cut).landmarks) seen.push(back(p, b)); } catch { /* one bad picture */ } cut.close(); }
  return [...people, ...seeker.take(seen, people, poses, a)];
}
init().catch((e) => postMessage({ error: String(e?.message || e) }));

// The hand model is only fetched for the game that needs it.
async function initHands() {
  if (hl) return; hl = 'loading'; try { while (!lm) await new Promise((r) => setTimeout(r, 100)); const make = (d) => alone(async () => (await rearm(), HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: HANDS, delegate: d }, runningMode: 'IMAGE', numHands: 2, minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35 })));
    try { hl = await make(delegate); } catch { hl = await make('CPU'); } postMessage({ handsReady: true }); } catch (e) { hl = null; postMessage({ handsError: String(e?.message || e) }); }
}
function look({ frame, who, t }) { let s = null, n = null, seen = false; if (hl?.detect) try { const r = hl.detect(frame); seen = r.landmarks.length > 0; s = own(r.landmarks, r.worldLandmarks.map(sign)); n = own(r.landmarks, r.worldLandmarks.map(count)); } catch { /* one bad picture */ } frame.close(); postMessage({ hand: { who, s, n, seen, t } }); }

let last = 1;
onmessage = async ({ data: { frame, t, people: want, hands, hand, lite, fast: quick } }) => {
  if (lite) return lighter().catch(() => {}); // for test/track-bench.js
  if (quick !== undefined) { fast = quick; costs = []; slow = 0; if (!fast && hurried) { hurried = false; lighter('full').catch(() => {}); } return; } // the other games keep the finer model
  if (hands) return initHands(); if (hand) return look(hand);
  if (want) { if (want !== poses) { poses = want; await lm?.setOptions({ numPoses: poses }); if (poses > 1 && lm && !HAND) find(); } return; } // looking for a second person costs time, so only when two play
  if (!lm) { frame.close(); return postMessage({ people: [], t }); }
  let people = [], world; const from = performance.now();
  try {
    last = Math.max(last + 1, t);
    ({ landmarks: people, worldLandmarks: world } = lm.detectForVideo(frame, last));
    if (kind === 'full' && !HAND && people.length) { costs.push((performance.now() - from) / people.length); if (costs.length === 30) { const mid = costs.sort((a, b) => a - b)[15]; costs = []; slow = mid > (fast ? SLOW_FAST : SLOW) ? slow + 1 : 0; if (slow === 2) { hurried = fast && mid <= SLOW; lighter().catch(() => {}); } } }
    if (poses > 1) { people = once(people, frame.width / frame.height); if (people.length < poses) people = await seek(frame, people); }
  } catch (e) {
    if (delegate === 'GPU') { delegate = 'CPU'; lm = null; try { lm = await create(); } catch (x) { postMessage({ error: String(x) }); } }
    else postMessage({ error: String(e?.message || e) });
  }
  frame.close();
  postMessage({ people, world, t });
};
