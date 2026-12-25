// Pose detection (or hands, when loaded with ?hand) off the main thread, so the 3D scene never waits for it.
import { FilesetResolver, HandLandmarker, PoseLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs';
const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const HAND = new URLSearchParams(self.location.search).has('hand');
const MODEL = 'https://storage.googleapis.com/mediapipe-models/' + (HAND ? 'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task' : 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task');
let files, model, lm, delegate = 'GPU';

const create = () => (HAND ? HandLandmarker : PoseLandmarker).createFromOptions(files, {
  baseOptions: { modelAssetBuffer: model.slice(), delegate },
  runningMode: 'VIDEO',
  ...(HAND ? { numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 }
    : { numPoses: 1, minPoseDetectionConfidence: 0.55, minPosePresenceConfidence: 0.55, minTrackingConfidence: 0.5 }),
});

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

let last = 1;
onmessage = async ({ data: { frame, t } }) => {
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
