// Webcam in, landmarks out. Frames go only to the local worker.
export class Camera {
  constructor(onPeople, kind = 'pose') { // kind: 'pose' (whole body) or 'hand'
    this.kind = kind;
    this.video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
    this.on = false; this.busy = false; this.ready = false; this.error = null; this.progress = 0; this.onPeople = onPeople; this.last = 0; this.sent = 0;
  }
  load() {
    if (this.worker) return;
    this.worker = new Worker(new URL(this.kind === 'hand' ? './pose-worker.js?hand' : './pose-worker.js', import.meta.url), { type: 'module' });
    this.worker.onerror = (e) => { this.error = e.message || 'worker'; };
    this.worker.onmessage = ({ data }) => {
      if (data.progress) this.progress = data.progress;
      if (data.ready) { this.ready = true; this.delegate = data.delegate; }
      if (data.error) { this.error = data.error; this.busy = false; }
      if (data.people) { this.busy = false; this.cost = performance.now() - this.sent; this.onPeople(data.people, this.aspect, data.t / 1000, data.world); }
    };
  }
  get aspect() { return (this.video.videoWidth || 4) / (this.video.videoHeight || 3); }
  async open() {
    this.load();
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'Insecure' });
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    this.video.srcObject = this.stream; await this.video.play(); this.on = true;
  }
  close() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; this.on = false; }
  // Called every frame. One detection in flight, 24 per second at most, and slower on slow devices.
  tick(now) {
    if (!this.on || !this.ready || this.busy || this.video.readyState < 2 || now - this.last < Math.max(41, Math.min(150, (this.cost || 0) * 1.4))) return;
    this.last = now; this.busy = true;
    const w = this.kind === 'hand' ? 512 : 384, h = Math.round(w / this.aspect);
    createImageBitmap(this.video, { resizeWidth: w, resizeHeight: h }).catch(() => createImageBitmap(this.video))
      .then((frame) => { this.sent = performance.now(); this.worker.postMessage({ frame, t: now }, [frame]); }).catch(() => { this.busy = false; });
  }
}
