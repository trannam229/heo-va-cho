// Webcam in, landmarks out. Frames go only to the local worker.
import { crop } from './signs.js';
export class Camera {
  constructor(onPeople, kind = 'pose') { // kind: 'pose' (whole body) or 'hand'
    this.kind = kind;
    this.video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
    this.on = false; this.busy = false; this.ready = false; this.error = null; this.progress = 0; this.onPeople = onPeople; this.last = 0; this.sent = 0; this.handsReady = false; this.handsError = null; this.looking = 0; this.lookAt = 0; this.turn = 0; this.fresh = 0; // fresh: when the camera gave a picture nobody has looked at yet, 0 if there is none
  }
  load() {
    if (this.worker) return;
    this.worker = new Worker(new URL(this.kind === 'hand' ? './pose-worker.js?hand' : './pose-worker.js', import.meta.url), { type: 'module' });
    this.worker.onerror = (e) => { this.error = e.message || 'worker'; };
    this.worker.onmessage = ({ data }) => {
      if (data.progress) this.progress = data.progress;
      if (data.kind) this.model = data.kind; if (data.findError) this.findError = data.findError; if (data.ready) { this.ready = true; this.delegate = data.delegate; }
      if (data.error) { this.error = data.error; this.busy = false; }
      if (data.handsReady) this.handsReady = true; if (data.handsError) this.handsError = data.handsError;
      if (data.hand) { this.looking = Math.max(0, this.looking - 1); this.onHand?.(data.hand); }
      if (data.people) { this.busy = false; this.cost = performance.now() - this.sent; this.onPeople(data.people, this.aspect, data.t / 1000, data.world); }
    };
  }
  people(n) { this.many = n; this.load(); this.worker.postMessage({ people: n }); }
  get aspect() { return (this.video.videoWidth || 4) / (this.video.videoHeight || 3); }
  loadHands() { this.load(); if (!this.askedHands) { this.askedHands = true; this.worker.postMessage({ hands: true }); } }
  async open(width = 640, height = 480) {
    this.load();
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'Insecure' });
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: 30 } } });
    this.video.srcObject = this.stream; await this.video.play(); this.on = true; this.watch();
  }
  close() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; this.on = false; }
  // Cuts out each player's hand from the full-size picture, about five times a second, and asks what it shows. onHand({ who, s: the sign, n: how many fingers, seen, t }) hears the answer.
  hands(now, bodies) {
    const v = this.video; if (!this.on || !this.handsReady || this.looking || v.readyState < 2 || now - this.lookAt < 170) return; this.lookAt = now; this.turn++;
    bodies.forEach((b, who) => { if (!b.present || !b.lm || !b.base) return; const q = crop(b.lm, b.base.w, this.aspect, v.videoWidth, v.videoHeight, b.blind > 1 && this.turn % 2 === 1); if (!q) return; this.looking++; // nothing found in the higher hand twice running: try the other one too
      createImageBitmap(v, q.x, q.y, q.s, q.s, { resizeWidth: 224, resizeHeight: 224, resizeQuality: 'medium' }).then((frame) => this.worker.postMessage({ hand: { frame, who, t: now } }, [frame])).catch(() => { this.looking--; }); });
  }
  // Notes the moment of every new picture. Without this the same picture could be looked at twice, or one that is already old, and speeds would be measured wrongly.
  watch() { const v = this.video, stream = this.stream; this.fresh = 0; this.seen = 0; if (v.requestVideoFrameCallback) { const next = (now) => { if (this.stream !== stream) return; this.fresh = this.seen = now; v.requestVideoFrameCallback(next); }; v.requestVideoFrameCallback(next); } }
  // Called every frame. One detection in flight, 30 per second at most, and slower on slow devices.
  tick(now) {
    if (!this.on || !this.ready || this.busy || this.video.readyState < 2 || now - this.last < Math.max(28, Math.min(150, (this.cost || 0) * 1.4))) return;
    const told = now - (this.seen || -1e9) < 250; if (told ? !this.fresh : now - this.last < 41) return; const t = told ? this.fresh : now; this.fresh = 0; // a browser that does not tell about new pictures is asked 24 times a second
    this.last = now; this.busy = true;
    const w = this.kind === 'hand' ? 512 : this.many > 2 ? 640 : 384, h = Math.round(w / this.aspect);
    createImageBitmap(this.video, { resizeWidth: w, resizeHeight: h }).catch(() => createImageBitmap(this.video))
      .then((frame) => { this.sent = performance.now(); this.worker.postMessage({ frame, t }, [frame]); }).catch(() => { this.busy = false; });
  }
}
