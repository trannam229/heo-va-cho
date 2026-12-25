// Pose detection (or hands, when loaded with ?hand) off the main thread, so the 3D scene never waits for it.
import { sign, count, own } from './signs.js';
import { FilesetResolver, PoseLandmarker, HandLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs';
const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const HAND = new URLSearchParams(self.location.search).has('hand');
const HANDS = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const MODEL = HAND ? HANDS : 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
let files, model, lm, hl, delegate = 'GPU', poses = 1;

// The library throws its WebAssembly factory away after one use, and a module is only ever loaded once: without this, neither a second model nor the CPU fallback could start.
const rearm = async () => { self.ModuleFactory = (await import(files.wasmLoaderPath)).default; };
const create = async () => {
  await rearm(); const n = poses, m = await (HAND ? HandLandmarker : PoseLandmarker).createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate },
    runningMode: 'VIDEO',
    ...(HAND ? { numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 }
      : { numPoses: n, minPoseDetectionConfidence: 0.55, minPosePresenceConfidence: 0.55, minTrackingConfidence: 0.5 }),
  });
  if (poses !== n) await m.setOptions({ numPoses: poses }); return m; // the number of players may have changed while the model was being made
};

async function init() {
  const res = await fetch(MODEL);
  if (!res.ok) throw new Error('model ' + res.status);
  const total = +res.headers.get('content-length') || 5777746, parts = [];
  let got = 0;
  for (const r = res.body.getReader(); ;) {
    const { done, value } = await r.read(); if (done) break;
    parts.push(value); got += value.length; postMessage({ progress: Math.min(1, got / total) });
  }
  model = new Uint8Array(await new Blob(parts).arrayBuffer());
  files = await FilesetResolver.forVisionTasks(WASM, true);
  try { lm = await create(); } catch { delegate = 'CPU'; lm = await create(); }
  try { lm.detectForVideo(new OffscreenCanvas(384, 288).transferToImageBitmap(), 1); } catch { /* warm-up only */ }
  postMessage({ ready: true, delegate });
}
init().catch((e) => postMessage({ error: String(e?.message || e) }));

// The hand model is only fetched for the game that needs it.
async function initHands() {
  if (hl) return; hl = 'loading'; try { while (!lm) await new Promise((r) => setTimeout(r, 100)); const make = async (d) => (await rearm(), HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: HANDS, delegate: d }, runningMode: 'IMAGE', numHands: 2, minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35 }));
    try { hl = await make(delegate); } catch { hl = await make('CPU'); } postMessage({ handsReady: true }); } catch (e) { hl = null; postMessage({ handsError: String(e?.message || e) }); }
}
function look({ frame, who, t }) { let s = null, n = null, seen = false; if (hl?.detect) try { const r = hl.detect(frame); seen = r.landmarks.length > 0; s = own(r.landmarks, r.worldLandmarks.map(sign)); n = own(r.landmarks, r.worldLandmarks.map(count)); } catch { /* one bad picture */ } frame.close(); postMessage({ hand: { who, s, n, seen, t } }); }

let last = 1;
onmessage = async ({ data: { frame, t, people: want, hands, hand } }) => {
  if (hands) return initHands(); if (hand) return look(hand);
  if (want) { if (want !== poses) { poses = want; await lm?.setOptions({ numPoses: poses }); } return; } // looking for a second person costs time, so only when two play
  if (!lm) { frame.close(); return postMessage({ people: [], t }); }
  let people = [], world;
  try {
    last = Math.max(last + 1, t);
    ({ landmarks: people, worldLandmarks: world } = lm.detectForVideo(frame, last));
  } catch (e) {
    if (delegate === 'GPU') { delegate = 'CPU'; lm = null; try { lm = await create(); } catch (x) { postMessage({ error: String(x) }); } }
    else postMessage({ error: String(e?.message || e) });
  }
  frame.close();
  postMessage({ people, world, t });
};
