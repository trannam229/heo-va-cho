// How a whole body plays each stroke: pure numbers, no DOM, no three.js. form(name, k, o) gives a piece of a pose to spread into what view.hero() returns (see the pose comment in party.js):
//   { feet, shift, sink, up, hips, twist, side, bow, tip, head, hands: { L, R }, tool: { L, R }, elbow: { L, R }, dance }
// k: 0 wound up, 0.5 contact (the frame the ball is struck or the blade lands), 1 followed through. Between them the hips lead, then the chest, the elbow, the hand and last the tool, as in a real swing.
// Wind-up from rest: mix(form('ready', 0, o), form(name, 0, o), w). Recovery: mix(form(name, 1, o), form('ready', 0, o), w). Both w 0..1, the legs leading.
// o, all optional: hand 'R' | 'L' (the striking hand: 'L' mirrors everything)   power 0..1 (size of the swing)   height (metres: where the ball is met)   reach (metres the hands stretch to the hero's right; negative: left)
//   two: false (backhand, cut with one hand)   fore: true (a forehand slice)   dir 'down' | 'up' | 'left' | 'right' (cut: the way the blade travels, in the hero's own frame; guard, parry: the way the COMING blade travels)
// Names: ready · forehand backhand slice volley serve smash dink · bat pitch · flip toss tap · guard cut thrust parry lunge · keeper dive · whirl release
// The hero's own frame, metres at scale 1 from the floor under it: x its right, y up, z forward. Turns (hips, twist, head) are positive to its left. A tool hangs from the hand towards tool = [dx, dy, dz, open].
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), STILL = { bob: 0, sway: 0, foot: 0, lift: 0 };

// who moves first: each part is at its pose for w(k) = k + a·sin(πk). Contact (the hands and tool at k = 0.5) is exact
const LEAD = { feet: 0.24, shift: 0.24, sink: 0.24, up: 0.14, hips: 0.17, twist: 0.1, side: 0.1, bow: 0.1, tip: 0.1, head: 0.1, elbow: 0.05, hands: 0, tool: 0 };
const warp = (k, a) => k + a * Math.sin(Math.PI * k);

// [k, what changes there]: everything not said stays as at the key before; the first key starts from `ready`
const READY = {
  feet: { L: [-0.26, 0.02, 0, 0.12, 0], R: [0.26, 0.02, 0, -0.12, 0] }, shift: [0, 0], sink: 0.06, up: 0, hips: 0, twist: 0, side: 0, bow: 0.1, tip: 0, head: 0,
  hands: { L: [-0.12, 1.12, 0.46], R: [0.18, 1.12, 0.46] }, tool: { R: [-0.1, 0.55, 0.83, 0], L: null }, elbow: { L: [-0.8, -0.7, -0.45], R: [0.8, -0.7, -0.45] },
};
const FORMS = {
  forehand: [
    [0, { twist: -0.55, hips: -0.75, bow: 0.12, sink: 0.1, shift: [0.08, -0.05], feet: { R: [0.34, -0.1, 0, -0.9, 0], L: [-0.14, 0.26, 0, -0.35, 0] }, hands: { R: [0.66, 1.3, -0.18], L: [0.02, 1.35, 0.55] }, tool: { R: [0.25, 0.45, -0.86, 0] }, elbow: { R: [0.6, -0.6, -0.5] } }],
    [0.3, { twist: -0.45, hips: -0.15, sink: 0.14, hands: { R: [0.72, 0.98, 0.02], L: [-0.2, 1.3, 0.5] }, tool: { R: [0.55, -0.15, -0.82, 0] } }],
    [0.5, { twist: -0.1, hips: 0.2, sink: 0.1, shift: [-0.08, 0.1], feet: { R: [0.34, -0.1, 0, -0.5, 0.55] }, hands: { R: [0.56, 1.1, 0.48], L: [-0.42, 1.25, 0.35] }, tool: { R: [0.97, 0.08, -0.15, 0] }, elbow: { R: [0.8, -0.8, -0.3] } }],
    [0.72, { twist: 0.4, hips: 0.45, sink: 0.07, hands: { R: [0.08, 1.45, 0.62] }, tool: { R: [-0.25, 0.75, 0.6, 0] }, elbow: { R: [0.6, -0.9, 0.2] } }],
    [1, { twist: 0.8, hips: 0.6, bow: 0.06, shift: [-0.1, 0.12], feet: { R: [0.3, -0.08, 0, 0.35, 0.9] }, hands: { R: [-0.3, 1.5, 0.45], L: [-0.55, 1.3, 0.2] }, tool: { R: [-0.75, 0.35, -0.55, 0] }, elbow: { R: [0.3, -0.5, 0.8] } }],
  ],
  backhand: [
    [0, { twist: 0.65, hips: 0.65, sink: 0.11, shift: [-0.08, -0.04], feet: { R: [0.06, 0.3, 0, 0.45, 0], L: [-0.32, -0.14, 0, 0.95, 0] }, hands: { R: [-0.34, 1.12, -0.06], L: [-0.38, 1.16, -0.14] }, tool: { R: [-0.4, 0.3, -0.87, 0] }, elbow: { R: [0.3, -0.9, -0.2], L: [-0.8, -0.5, -0.4] } }],
    [0.3, { twist: 0.55, hips: 0.3, sink: 0.15, hands: { R: [-0.52, 0.96, 0.14], L: [-0.55, 1.0, 0.05] }, tool: { R: [-0.8, -0.2, -0.56, 0] } }],
    [0.5, { twist: 0.1, hips: -0.05, sink: 0.11, shift: [0.04, 0.08], feet: { L: [-0.32, -0.14, 0, 0.6, 0.5] }, hands: { R: [-0.13, 1.14, 0.56], L: [-0.21, 1.16, 0.53] }, tool: { R: [-0.96, 0.05, 0.1, 0] }, elbow: { R: [0.8, -0.7, -0.2], L: [-0.6, -0.9, 0] } }],
    [0.72, { twist: -0.45, hips: -0.35, sink: 0.07, hands: { R: [0.3, 1.4, 0.56], L: [0.2, 1.38, 0.58] }, tool: { R: [0.1, 0.7, 0.7, 0] } }],
    [1, { twist: -0.7, hips: -0.45, bow: 0.05, shift: [0.08, 0.1], feet: { L: [-0.3, -0.1, 0, 0.1, 0.8] }, hands: { R: [0.48, 1.56, 0.36], L: [0.36, 1.58, 0.44] }, tool: { R: [0.6, 0.25, -0.76, 0] }, elbow: { R: [0.9, -0.3, 0.2], L: [-0.4, -0.9, 0.2] } }],
  ],
  slice: [
    [0, { twist: 0.6, hips: 0.55, sink: 0.08, shift: [-0.07, -0.03], feet: { R: [0.08, 0.3, 0, 0.45, 0], L: [-0.3, -0.14, 0, 0.9, 0] }, hands: { R: [-0.26, 1.54, 0.3], L: [-0.42, 1.5, 0.16] }, tool: { R: [-0.55, 0.72, -0.43, 0.3] }, elbow: { R: [0.2, -1, 0.1], L: [-0.9, -0.4, -0.3] } }],
    [0.5, { twist: 0.2, hips: 0.15, sink: 0.13, shift: [0.02, 0.09], hands: { R: [-0.02, 1.14, 0.56], L: [-0.5, 1.3, 0] }, tool: { R: [-0.96, 0.06, 0.1, 0.55] }, elbow: { R: [0.8, -0.7, -0.2] } }],
    [1, { twist: -0.1, hips: 0, sink: 0.12, hands: { R: [0.4, 1.0, 0.58], L: [-0.64, 1.28, -0.16] }, tool: { R: [0.25, 0.1, 0.96, 0.8] } }],
  ],
  'slice.fore': [
    [0, { twist: -0.55, hips: -0.5, sink: 0.08, feet: { R: [0.3, -0.08, 0, -0.7, 0], L: [-0.18, 0.22, 0, -0.2, 0] }, hands: { R: [0.55, 1.55, 0.14], L: [-0.1, 1.35, 0.52] }, tool: { R: [0.3, 0.8, -0.5, 0.4] }, elbow: { R: [0.9, -0.3, -0.3] } }],
    [0.5, { twist: -0.15, hips: -0.05, sink: 0.13, shift: [-0.05, 0.08], hands: { R: [0.5, 1.12, 0.52], L: [-0.4, 1.25, 0.3] }, tool: { R: [0.95, 0.15, 0.1, 0.55] } }],
    [1, { twist: 0.25, hips: 0.2, hands: { R: [-0.02, 0.96, 0.6], L: [-0.55, 1.25, 0.1] }, tool: { R: [-0.3, 0.05, 0.95, 0.8] } }],
  ],
  volley: [
    [0, { twist: -0.3, hips: -0.2, sink: 0.12, hands: { R: [0.5, 1.42, 0.28], L: [-0.2, 1.3, 0.48] }, tool: { R: [0.3, 0.95, 0.05, 0.15] } }],
    [0.5, { twist: -0.08, hips: 0.05, sink: 0.15, shift: [-0.03, 0.14], feet: { L: [-0.22, 0.36, 0, 0.05, 0], R: [0.3, -0.06, 0, -0.5, 0.4] }, hands: { R: [0.48, 1.36, 0.6] }, tool: { R: [0.55, 0.78, 0.3, 0.2] } }],
    [1, { twist: 0.06, hands: { R: [0.36, 1.2, 0.63] }, tool: { R: [0.42, 0.65, 0.63, 0.3] } }],
  ],
  serve: [
    [0, { twist: -0.75, hips: -0.6, side: -0.28, bow: -0.1, sink: 0.2, shift: [0.05, -0.06], feet: { L: [-0.16, 0.24, 0, -0.45, 0], R: [0.26, -0.14, 0, -0.95, 0] }, hands: { L: [-0.46, 2.0, 0.34], R: [0.64, 1.72, -0.12] }, tool: { R: [-0.1, 0.8, -0.6, 0] }, elbow: { R: [1, -0.15, -0.3], L: [-1, -0.2, 0] } }],
    [0.25, { twist: -0.55, hips: -0.2, side: -0.32, sink: 0.14, hands: { L: [-0.46, 1.74, 0.46], R: [0.55, 1.62, -0.3] }, tool: { R: [0.12, -0.95, -0.28, 0] }, elbow: { R: [0.8, 0.6, 0] } }], // the racket drops behind the back
    [0.5, { twist: -0.1, hips: 0.15, side: -0.2, bow: 0.05, sink: 0, up: 0.12, shift: [-0.03, 0.08], feet: { L: [-0.16, 0.24, 0.1, -0.3, 0.6], R: [0.26, -0.14, 0.08, -0.6, 0.8] }, hands: { L: [-0.24, 1.28, 0.46], R: [0.46, 2.08, 0.26] }, tool: { R: [0.06, 0.97, 0.22, 0] }, elbow: { R: [1, -0.2, 0.1], L: [-0.8, -0.7, -0.2] } }],
    [0.7, { twist: 0.45, hips: 0.35, side: -0.05, bow: 0.35, up: 0.02, sink: 0.06, hands: { L: [-0.36, 1.15, 0.3], R: [0.1, 1.28, 0.66] }, tool: { R: [-0.4, -0.65, 0.65, 0] }, elbow: { R: [0.9, -0.3, 0] } }],
    [1, { twist: 0.65, hips: 0.45, bow: 0.42, up: 0, sink: 0.14, shift: [-0.05, 0.14], feet: { L: [-0.18, 0.3, 0, -0.1, 0], R: [0.24, -0.34, 0.24, -0.3, 0.9] }, hands: { L: [-0.4, 1.12, 0.14], R: [-0.34, 0.92, 0.36] }, tool: { R: [-0.75, -0.55, -0.35, 0] }, elbow: { R: [0.5, -0.6, 0.6] } }],
  ],
  smash: [
    [0, { twist: -0.8, hips: -0.65, side: -0.18, bow: -0.08, sink: 0.16, shift: [0.07, -0.08], feet: { L: [-0.18, 0.28, 0, -0.55, 0], R: [0.28, -0.18, 0, -1.1, 0] }, hands: { L: [-0.44, 1.98, 0.44], R: [0.62, 1.74, -0.1] }, tool: { R: [-0.25, 0.55, -0.8, 0] }, elbow: { R: [1, -0.25, -0.35], L: [-1, -0.2, 0] } }],
    [0.25, { twist: -0.6, hips: -0.25, hands: { L: [-0.44, 1.84, 0.5], R: [0.55, 1.66, -0.28] }, tool: { R: [0.1, -0.85, -0.5, 0] }, elbow: { R: [0.85, 0.5, 0] } }],
    [0.5, { twist: -0.1, hips: 0.2, side: -0.14, bow: 0.1, sink: 0.04, up: 0.08, shift: [-0.04, 0.1], feet: { R: [0.28, -0.18, 0.06, -0.6, 0.8] }, hands: { L: [-0.3, 1.25, 0.4], R: [0.46, 2.06, 0.34] }, tool: { R: [0.04, 0.9, 0.44, 0] }, elbow: { R: [1, -0.2, 0.1], L: [-0.8, -0.7, -0.2] } }],
    [0.72, { twist: 0.5, hips: 0.4, bow: 0.4, up: 0, sink: 0.1, hands: { R: [0.06, 1.2, 0.68], L: [-0.4, 1.12, 0.2] }, tool: { R: [-0.45, -0.7, 0.55, 0] } }],
    [1, { twist: 0.65, hips: 0.45, sink: 0.14, feet: { R: [0.2, 0.02, 0, -0.2, 0.5] }, hands: { R: [-0.34, 0.92, 0.38] }, tool: { R: [-0.75, -0.55, -0.35, 0] }, elbow: { R: [0.5, -0.6, 0.6] } }],
  ],
  dink: [
    [0, { sink: 0.2, bow: 0.26, twist: -0.18, hips: -0.12, feet: { L: [-0.3, 0.14, 0, 0.1, 0], R: [0.3, -0.04, 0, -0.35, 0] }, hands: { R: [0.48, 0.94, 0.34], L: [-0.3, 1.05, 0.46] }, tool: { R: [0.62, -0.64, 0.45, 0.35] } }],
    [0.5, { sink: 0.18, shift: [0, 0.08], twist: -0.04, hips: 0, hands: { R: [0.4, 0.98, 0.6] }, tool: { R: [0.45, -0.46, 0.77, 0.45] } }],
    [1, { sink: 0.11, bow: 0.2, shift: [0, 0.11], twist: 0.08, hands: { R: [0.27, 1.16, 0.65], L: [-0.36, 1.05, 0.36] }, tool: { R: [0.28, -0.08, 0.96, 0.5] } }],
  ],
  bat: [ // the pitcher is to the hero's left (for a right-hander): the left foot strides that way, the back heel comes up
    [0, { twist: -0.55, hips: -0.3, bow: 0.14, sink: 0.12, shift: [0.12, 0], feet: { L: [-0.34, 0.03, 0.07, 0.5, 0], R: [0.34, 0, 0, -0.05, 0] }, hands: { R: [0.5, 1.5, 0.18] }, tool: { R: [0.3, 0.9, -0.3, 0] }, elbow: { R: [1, -0.4, -0.4], L: [-0.3, -1, 0.2] } }],
    [0.3, { twist: -0.45, hips: 0.35, sink: 0.14, shift: [-0.04, 0], feet: { L: [-0.46, 0.04, 0, 0.55, 0] }, hands: { R: [0.42, 1.28, 0.36] }, tool: { R: [0.75, 0.3, -0.58, 0] } }],
    [0.5, { twist: 0.05, hips: 0.8, shift: [-0.1, 0], feet: { R: [0.34, 0, 0, 0.75, 0.7] }, hands: { R: [-0.02, 1.14, 0.57] }, tool: { R: [0.04, -0.05, 1, 0] }, elbow: { R: [0.8, -0.8, -0.2], L: [-0.8, -0.8, -0.2] } }],
    [0.72, { twist: 0.55, hips: 0.95, sink: 0.1, hands: { R: [-0.46, 1.28, 0.45] }, tool: { R: [-0.86, 0.1, 0.5, 0] } }],
    [1, { twist: 0.85, hips: 1.0, bow: 0.06, feet: { R: [0.3, 0.02, 0, 1.1, 1.0] }, hands: { R: [-0.42, 1.6, 0.34] }, tool: { R: [0.2, 0.1, -0.97, 0] }, elbow: { R: [0.2, -0.7, 0.7], L: [-1, -0.2, 0.2] } }],
  ],
  pitch: [ // thrown to the front: the front knee comes up, the body turns away, strides, and whips the arm over the top
    [0, { twist: -0.55, hips: -1.0, bow: 0, sink: 0.02, shift: [0.08, -0.08], feet: { L: [-0.02, 0.08, 0.42, -0.9, 0], R: [0.2, -0.06, 0, -1.2, 0] }, hands: { R: [0.12, 1.36, 0.46], L: [0.02, 1.36, 0.48] }, tool: { R: [0, 1, 0, 0] }, elbow: { R: [1, -0.5, -0.2], L: [-1, -0.5, 0] } }],
    [0.25, { twist: -0.75, hips: -0.45, sink: 0.16, shift: [0, 0.08], feet: { L: [-0.12, 0.56, 0.08, -0.2, 0], R: [0.24, -0.12, 0, -1.1, 0] }, hands: { R: [0.66, 1.3, -0.3], L: [-0.2, 1.48, 0.54] }, tool: { R: [0.3, -0.2, -0.93, 0] }, elbow: { R: [0.3, -1, -0.2] } }],
    [0.38, { twist: -0.4, hips: 0.1, side: -0.18, feet: { L: [-0.14, 0.56, 0, -0.1, 0] }, hands: { R: [0.66, 1.76, -0.22] }, tool: { R: [0, 0.3, -0.95, 0] }, elbow: { R: [1, 0.1, -0.2] } }],
    [0.5, { twist: 0.3, hips: 0.35, side: -0.22, bow: 0.36, sink: 0.14, shift: [-0.04, 0.22], feet: { R: [0.24, -0.12, 0.02, -0.4, 0.9] }, hands: { R: [0.46, 1.96, 0.46], L: [-0.36, 1.1, 0.26] }, tool: { R: [0, 0.75, 0.66, 0] }, elbow: { R: [1, -0.15, 0] } }],
    [0.72, { twist: 0.62, bow: 0.55, hands: { R: [-0.08, 1.08, 0.68], L: [-0.4, 1.12, 0.1] }, tool: { R: [-0.4, -0.7, 0.6, 0] } }],
    [1, { twist: 0.75, hips: 0.45, side: -0.1, bow: 0.66, sink: 0.14, shift: [-0.06, 0.26], feet: { R: [0.26, -0.3, 0.38, -0.1, 0.9] }, hands: { R: [-0.34, 0.76, 0.42] }, tool: { R: [-0.6, -0.75, -0.3, 0] }, elbow: { R: [0.6, -0.5, 0.6] } }],
  ],
  flip: [ // đánh khăng, hất: the long stick under the short one that lies across the hole, then a scoop up and forward with legs and back
    [0, { bow: 0.62, sink: 0.3, feet: { L: [-0.3, 0.06, 0, 0.25, 0], R: [0.3, -0.04, 0, -0.25, 0] }, hands: { R: [0.14, 0.66, 0.5], L: [0.02, 0.73, 0.46] }, tool: { R: [0, -0.9, 0.44, 0] } }],
    [0.5, { bow: 0.46, sink: 0.24, shift: [0, 0.05], hands: { R: [0.14, 0.82, 0.6], L: [0.02, 0.86, 0.55] }, tool: { R: [0, -0.5, 0.87, 0] } }],
    [0.72, { bow: 0.2, sink: 0.1, hands: { R: [0.14, 1.25, 0.63], L: [0.02, 1.22, 0.58] }, tool: { R: [0, 0.45, 0.9, 0] } }],
    [1, { bow: -0.06, sink: 0.02, shift: [0, 0.08], feet: { L: [-0.3, 0.06, 0, 0.25, 0.4], R: [0.3, -0.04, 0, -0.25, 0.4] }, hands: { R: [0.3, 1.66, 0.52], L: [0.12, 1.6, 0.52] }, tool: { R: [0, 0.96, 0.28, 0] } }],
  ],
  toss: [ // tung rồi vụt: the other hand lobs the short stick up, the long one meets it level
    [0, { twist: -0.45, hips: -0.3, sink: 0.08, shift: [0.07, -0.04], feet: { L: [-0.22, 0.2, 0, -0.1, 0], R: [0.3, -0.1, 0, -0.6, 0] }, hands: { R: [0.58, 1.3, -0.04], L: [-0.16, 1.1, 0.52] }, tool: { R: [0.35, 0.82, -0.45, 0] } }],
    [0.25, { twist: -0.6, sink: 0.12, hands: { R: [0.62, 1.42, -0.12], L: [-0.14, 1.66, 0.56] }, tool: { R: [0.3, 0.55, -0.78, 0] } }],
    [0.5, { twist: -0.05, hips: 0.2, sink: 0.08, shift: [-0.06, 0.08], feet: { R: [0.3, -0.1, 0, -0.3, 0.5] }, hands: { R: [0.52, 1.3, 0.54], L: [-0.42, 1.18, 0.3] }, tool: { R: [0.45, 0.02, 0.9, 0] } }],
    [1, { twist: 0.75, hips: 0.55, shift: [-0.09, 0.1], feet: { R: [0.28, -0.08, 0, 0.2, 0.85] }, hands: { R: [-0.3, 1.44, 0.48], L: [-0.55, 1.2, 0.1] }, tool: { R: [-0.8, 0.25, -0.55, 0] }, elbow: { R: [0.4, -0.6, 0.6] } }],
  ],
  tap: [ // gõ gà: tap one end of the short stick so that it jumps up, then strike it in the air
    [0, { bow: 0.4, sink: 0.2, twist: -0.2, feet: { L: [-0.24, 0.2, 0, -0.1, 0], R: [0.3, -0.08, 0, -0.45, 0] }, hands: { R: [0.42, 1.16, 0.46], L: [-0.34, 1.02, 0.3] }, tool: { R: [0.05, 0.3, 0.95, 0] } }],
    [0.15, { bow: 0.5, sink: 0.24, hands: { R: [0.4, 0.84, 0.52] }, tool: { R: [0.05, -0.62, 0.78, 0] } }],
    [0.32, { bow: 0.16, sink: 0.1, twist: -0.55, hips: -0.3, hands: { R: [0.6, 1.36, 0], L: [-0.14, 1.35, 0.52] }, tool: { R: [0.35, 0.6, -0.7, 0] } }],
    [0.5, { twist: -0.05, hips: 0.2, sink: 0.08, shift: [-0.05, 0.08], feet: { R: [0.3, -0.08, 0, -0.2, 0.5] }, hands: { R: [0.52, 1.32, 0.54], L: [-0.42, 1.18, 0.3] }, tool: { R: [0.45, 0.02, 0.9, 0] } }],
    [1, { twist: 0.75, hips: 0.55, bow: 0.1, feet: { R: [0.28, -0.06, 0, 0.2, 0.85] }, hands: { R: [-0.3, 1.44, 0.48], L: [-0.55, 1.2, 0.1] }, tool: { R: [-0.8, 0.25, -0.55, 0] }, elbow: { R: [0.4, -0.6, 0.6] } }],
  ],
  thrust: [
    [0, { twist: -0.25, hips: -0.2, sink: 0.14, shift: [0, -0.08], feet: { L: [-0.22, -0.18, 0, 0.75, 0], R: [0.2, 0.3, 0, -0.05, 0] }, hands: { R: [0.4, 1.14, 0.1], L: [0.3, 1.1, 0.1] }, tool: { R: [0, 0.14, 0.99, 0] }, elbow: { R: [0.7, -0.5, -0.9] } }],
    [0.5, { twist: 0.15, hips: 0.1, bow: 0.24, sink: 0.22, shift: [0, 0.2], feet: { L: [-0.22, -0.2, 0, 0.75, 0.3], R: [0.2, 0.6, 0, 0, 0] }, hands: { R: [0.22, 1.32, 0.86], L: [0.14, 1.29, 0.8] }, tool: { R: [0, 0.06, 1, 0] }, elbow: { R: [0.8, -0.9, 0] } }],
    [1, { bow: 0.3, sink: 0.25, shift: [0, 0.22], hands: { R: [0.21, 1.3, 0.88], L: [0.13, 1.27, 0.82] } }],
  ],
  lunge: [
    [0, { sink: 0.12, shift: [0, -0.08], feet: { L: [-0.22, -0.18, 0, 0.75, 0], R: [0.2, 0.26, 0, -0.05, 0] }, hands: { R: [0.34, 1.25, 0.34], L: [-0.4, 1.2, -0.1] }, tool: { R: [0, 0.3, 0.95, 0] } }],
    [0.5, { bow: 0.3, sink: 0.3, shift: [0, 0.24], feet: { L: [-0.24, -0.24, 0, 0.9, 0.2], R: [0.18, 0.8, 0, 0, 0] }, hands: { R: [0.26, 1.2, 0.86], L: [-0.5, 1.05, -0.24] }, tool: { R: [0, 0.05, 1, 0] } }],
    [1, { bow: 0.34, sink: 0.32, hands: { R: [0.26, 1.16, 0.87] } }],
  ],
  release: [
    [0, { twist: -0.55, hips: -0.5, bow: 0.14, sink: 0.14, shift: [0.06, -0.08], feet: { L: [-0.2, 0.3, 0, -0.1, 0], R: [0.28, -0.16, 0, -0.75, 0] }, hands: { R: [0.54, 0.92, -0.2], L: [-0.3, 1.45, 0.46] }, tool: { R: [0.1, -0.55, -0.83, 0] }, elbow: { R: [0.8, -0.3, -0.6] } }],
    [0.5, { twist: 0.1, hips: 0.2, bow: 0, sink: 0.05, shift: [-0.02, 0.1], feet: { R: [0.28, -0.16, 0, -0.4, 0.8] }, hands: { R: [0.48, 1.9, 0.48], L: [-0.44, 1.15, 0.12] }, tool: { R: [0, 0.75, 0.66, 0] }, elbow: { R: [1, -0.4, 0] } }],
    [1, { twist: 0.4, hips: 0.35, bow: -0.04, sink: 0.02, shift: [-0.04, 0.14], feet: { L: [-0.2, 0.34, 0, 0, 0], R: [0.22, -0.02, 0.06, -0.1, 0.9] }, hands: { R: [0.26, 1.8, 0.66], L: [-0.42, 1.05, -0.06] }, tool: { R: [-0.1, 0.6, 0.8, 0] } }],
  ],
};

const PARTS = ['feet', 'shift', 'sink', 'up', 'hips', 'twist', 'side', 'bow', 'tip', 'head', 'hands', 'tool', 'elbow'];
const merge = (base, over) => { const q = { ...base, ...over }; for (const k of ['feet', 'hands', 'tool', 'elbow']) q[k] = { ...base[k], ...over[k] }; return q; };
for (const name in FORMS) { let last = READY; FORMS[name] = FORMS[name].map(([k, over]) => [k, (last = merge(last, over))]); }

// cubic through the keys (slopes from the neighbours, at rest at both ends), for a number or a list of numbers
function spline(keys, t, get) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [ta, A] = keys[i], [tb, B] = keys[i + 1], h = tb - ta, u = clamp((t - ta) / h, 0, 1), u2 = u * u, u3 = u2 * u, a = get(A), b = get(B), p = i ? get(keys[i - 1][1]) : null, n = i + 2 < keys.length ? get(keys[i + 2][1]) : null;
  const one = (va, vb, vp, vn) => { const ma = vp === null ? 0 : ((vb - vp) / (tb - keys[i - 1][0])) * h, mb = vn === null ? 0 : ((vn - va) / (keys[i + 2][0] - ta)) * h; return (2 * u3 - 3 * u2 + 1) * va + (u3 - 2 * u2 + u) * ma + (-2 * u3 + 3 * u2) * vb + (u3 - u2) * mb; };
  return Array.isArray(a) ? a.map((v, j) => one(v, b[j], p && p[j], n && n[j])) : one(a, b, p, n);
}
function sample(keys, k) {
  const out = {};
  for (const part of PARTS) { const t = clamp(warp(k, LEAD[part]), 0, 1);
    if (part === 'feet' || part === 'hands' || part === 'elbow') out[part] = { L: spline(keys, t, (q) => q[part].L), R: spline(keys, t, (q) => q[part].R) };
    else if (part === 'tool') out.tool = { R: spline(keys, t, (q) => q.tool.R), L: null };
    else out[part] = spline(keys, t, (q) => q[part]); }
  return out;
}

const WAY = { down: [0, -1], up: [0, 1], left: [-1, 0], right: [1, 0] };
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l, 0]; };
const fresh = () => merge(READY, { shift: [...READY.shift] });
// sword, whirl and the keeper are worked out from where the blade or the ball is, not from keys
const MADE = {
  ready: () => fresh(),
  // both hands on the grip, out in front; the blade leads from behind the shoulder, through the middle, and on past
  cut(k, o) {
    const [dx, dy] = WAY[o.dir ?? 'down'], p = fresh(), ease = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); }, hk = ease(k) * 2 - 1, body = ease(warp(k, 0.2)) * 2 - 1, f = -2.0 + 3.5 * ease(k) - 0.25 * Math.sin(Math.PI * k) ** 2;
    const hand = [0.14 + dx * 0.44 * hk + Math.abs(dy) * 0.12, 1.34 + dy * 0.44 * hk, 0.64 - 0.12 * hk * hk];
    const blade = unit(dx * Math.sin(f), dy * Math.sin(f) + 0.04, Math.cos(f));
    p.hands = { R: hand, L: [hand[0] - blade[0] * 0.09, hand[1] - blade[1] * 0.09 - 0.02, hand[2] - blade[2] * 0.09] }; p.tool = { R: blade, L: null };
    p.twist = dx ? -dx * 0.55 * body : -0.25 + 0.4 * ease(warp(k, 0.1)); p.hips = dx ? -dx * 0.4 * ease(warp(k, 0.24)) * 2 + dx * 0.4 : -0.2 + 0.3 * ease(warp(k, 0.24));
    p.bow = 0.12 - dy * 0.2 * ease(warp(k, 0.15)) + (dy > 0 ? dy * 0.2 : 0); p.sink = 0.1 + (dy < 0 ? 0.1 * ease(warp(k, 0.24)) : dy > 0 ? 0.14 * (1 - ease(warp(k, 0.24))) : 0.05); p.shift = [-dx * 0.08 * body, -0.06 + 0.16 * ease(warp(k, 0.24))];
    p.feet = { L: [-0.24, -0.14, 0, 0.6, 0.5 * ease(k)], R: [0.24, 0.28, 0.1 * Math.sin(Math.PI * clamp(k * 1.6, 0, 1)), -0.1, 0] };
    p.elbow = { R: [1, -0.6, -0.3], L: [-1, -0.6, -0.2] }; return p;
  },
  // the blade across the coming cut, on the side it comes from. parry: k .5 the blades meet, then it pushes through
  parry(k, o) {
    const [dx, dy] = WAY[o.dir ?? 'down'], p = fresh(), push = Math.sin(Math.PI * clamp(k, 0, 1)) * 0.08 + 0.05 * clamp(k * 2 - 1, 0, 1);
    const hand = dy < 0 ? [0.48, 2.02, 0.42] : dy > 0 ? [0.4, 0.98, 0.54] : [-dx * 0.36 + 0.1, 1.14, 0.56], blade = dy ? unit(-0.94, dy < 0 ? 0.34 : 0, 0.12) : unit(-dx * 0.06, 0.98, 0.18);
    hand[0] -= dx * push; hand[1] -= dy * push; hand[2] += push * 0.6;
    p.hands = { R: hand, L: [hand[0] - blade[0] * 0.1, hand[1] - blade[1] * 0.1 - 0.03, hand[2] - blade[2] * 0.1] }; p.tool = { R: blade, L: null };
    p.sink = dy < 0 ? 0.04 : 0.12 + (dy > 0 ? 0.08 : 0); /* standing tall under a blow from above: that much more reach */ p.bow = dy < 0 ? 0.02 : 0.16; p.twist = dx * 0.25; p.hips = dx * 0.15; p.shift = [-dx * 0.05, -0.04 * clamp(k * 2, 0, 1)];
    p.feet = { L: [-0.28, -0.12, 0, 0.55, 0], R: [0.26, 0.22, 0, -0.1, 0] }; p.elbow = { R: [1, -0.5, -0.2], L: [-1, -0.6, -0.1] }; return p;
  },
  // hands low and apart; k .5 they are at (reach, height); k 1 the ball is pulled to the chest
  keeper(k, o) {
    const p = fresh(), go = clamp(k * 2, 0, 1), g = go * go * (3 - 2 * go), back = clamp(k * 2 - 1, 0, 1), b = back * back * (3 - 2 * back), r = o.reach ?? 0, y = o.height ?? 1.3, legs = Math.sin((Math.PI / 2) * go);
    const at = (s) => { const wide = [s * 0.46, 1.08, 0.42], ball = [r * 0.9 + s * 0.17, y, 0.5], chest = [s * 0.13, 1.18, 0.4]; return wide.map((v, i) => (v + (ball[i] - v) * g) * (1 - b) + chest[i] * b); };
    p.hands = { L: at(-1), R: at(1) };
    p.sink = 0.22 - 0.14 * g * clamp(y - 0.9, 0, 1) + clamp(1 - y, 0, 0.5) * 0.3 * g; p.bow = 0.22 + clamp(1.2 - y, 0, 0.7) * 0.5 * g - 0.1 * b; p.side = r * 0.3 * g * (1 - b); p.shift = [r * 0.22 * legs * (1 - b), 0];
    p.feet = { L: [-0.34 + Math.min(0, r) * 0.45 * legs, 0.06, 0, 0.25, 0], R: [0.34 + Math.max(0, r) * 0.45 * legs, 0.06, 0, -0.25, 0] }; return p;
  },
  // k .5 in the air at full stretch, 1 down on the side
  dive(k, o) {
    const p = fresh(), r = o.reach ?? 0.9, s = r < 0 ? -1 : 1, far = Math.min(1, Math.abs(r)), go = clamp(k * 2, 0, 1), g = go * go * (3 - 2 * go), land = clamp(k * 2 - 1, 0, 1), l = land * land * (3 - 2 * land), y = o.height ?? 1.3;
    const lead = Math.sin((Math.PI / 2) * go), at = (q) => { const from = [q * 0.46, 1.08, 0.42], to = [q * 0.42 + s * 0.08, 2.08 + (q === s ? 0.04 : -0.06), 0.34]; return from.map((v, i) => v + (to[i] - v) * g); };
    p.hands = { L: at(-1), R: at(1) };
    p.tip = s * (0.6 + 0.55 * far) * g + s * (1.5 - 0.6 - 0.55 * far) * l; p.up = (0.1 + clamp(y - 1.3, -0.3, 0.6)) * Math.sin(Math.PI * go * 0.5) * (1 - l) - 0.62 * l; p.shift = [s * 0.12 * lead * (1 - l), 0]; p.sink = 0.2 * (1 - g); p.bow = 0.2 * (1 - g);
    p.feet = { L: [-0.34 + (s > 0 ? 0 : -0.1) * g, 0.06, s > 0 ? 0.3 * g * (1 - l) : 0, 0.25, s > 0 ? 0.5 * g : 0.8 * g], R: [0.34 + (s < 0 ? 0 : 0.1) * g, 0.06, s < 0 ? 0.3 * g * (1 - l) : 0, -0.25, s < 0 ? 0.5 * g : 0.8 * g] };
    p.elbow = { L: [-1, 0, -0.1], R: [1, 0, -0.1] }; return p;
  },
  // the còn on its string goes round beside the body, one turn for k 0..1; the knees ride with it
  whirl(k) {
    const p = fresh(), a = k * Math.PI * 2, hand = [0.56 + 0.03 * Math.sin(a), 1.2 + 0.2 * Math.cos(a), 0.14 + 0.2 * Math.sin(a)];
    p.hands = { R: hand, L: [-0.34, 1.3, 0.46] }; p.tool = { R: unit(0.18, Math.cos(a - 0.8), Math.sin(a - 0.8)), L: null };
    p.sink = 0.09 + 0.03 * Math.cos(a + 0.9); p.bow = 0.08; p.twist = -0.22 + 0.08 * Math.sin(a + 0.6); p.hips = -0.25; p.shift = [0.04 + 0.02 * Math.sin(a + 0.9), -0.02];
    p.feet = { L: [-0.22, 0.24, 0, -0.1, 0], R: [0.28, -0.12, 0, -0.7, 0] }; p.elbow = { R: [0.9, -0.6, -0.4], L: [-0.8, -0.7, -0.3] }; return p;
  },
};
MADE.guard = (k, o) => mix(fresh(), MADE.parry(0, o), clamp(k * 2, 0, 1));

const flipped = (p) => {
  const x = (v) => v && v.map((q, i) => (i === 0 ? -q : q)), foot = (v) => v.map((q, i) => (i === 0 || i === 3 ? -q : q));
  return { ...p, feet: { L: foot(p.feet.R), R: foot(p.feet.L) }, shift: x(p.shift), hips: -p.hips, twist: -p.twist, side: -p.side, head: -p.head, tip: -p.tip, hands: { L: x(p.hands.R), R: x(p.hands.L) }, tool: { L: x(p.tool.R), R: x(p.tool.L) }, elbow: { L: x(p.elbow.R), R: x(p.elbow.L) } };
};
const MIRROR = { left: 'right', right: 'left' };

export function form(name, k, o = {}) {
  const left = o.hand === 'L';
  k = name === 'whirl' ? k - Math.floor(k) : clamp(k, 0, 1);
  if (name === 'slice' && o.fore) name = 'slice.fore';
  // the sword, the keeper and the còn take `dir` and `reach` in the hero's own frame, so they are turned round before the mirroring turns them back
  const own = left ? { ...o, dir: MIRROR[o.dir] ?? o.dir, reach: o.reach === undefined ? (name === 'dive' ? -0.9 : 0) : -o.reach } : o;
  let p = MADE[name]?.(k, own) ?? (FORMS[name] ? sample(FORMS[name], k) : null);
  if (!p) throw new Error(`no such form: ${name}`);
  const keys = FORMS[name], bell = Math.max(0, 1 - (2 * k - 1) ** 2);
  if (keys) {
    const two = o.two !== false;
    if (o.power !== undefined) { const c = sample(keys, 0.5), q = 0.55 + 0.45 * clamp(o.power, 0, 1), to = (v, m) => m + (v - m) * q; for (const s of ['L', 'R']) p.hands[s] = p.hands[s].map((v, i) => to(v, c.hands[s][i])); p.twist = to(p.twist, c.twist); p.hips = to(p.hips, c.hips); p.shift = p.shift.map((v, i) => to(v, c.shift[i])); }
    if (name === 'bat' && two) p.hands.L = p.hands.R.map((v, i) => v - p.tool.R[i] * 0.1); // the knob hand, under the other on the handle
    if (name === 'backhand' && !two) { p.hands.L = [-0.6 - 0.1 * k, 1.2, -0.1 - 0.15 * k]; p.elbow.L = [-0.8, -0.5, -0.6]; p.hands.R[0] += 0.16 * k; }
  }
  p.head -= p.twist * 0.75; // the eyes stay on the ball while the chest turns
  if (left) p = flipped(p);
  if (keys && (o.height !== undefined || o.reach)) {
    if (o.height !== undefined) { const at = sample(keys, 0.5).hands.R[1], d = clamp(o.height - at, -0.8, 0.45) * bell; p.hands.L = [p.hands.L[0], p.hands.L[1] + d, p.hands.L[2]]; p.hands.R = [p.hands.R[0], p.hands.R[1] + d, p.hands.R[2]]; if (d < 0) { p.sink += -d * 0.35; p.bow += -d * 0.45; } else p.up += Math.max(0, d - 0.15); }
    if (o.reach) { const r = clamp(o.reach, -0.7, 0.7) * bell; for (const s of ['L', 'R']) p.hands[s] = [p.hands[s][0] + r * 0.45, p.hands[s][1], p.hands[s][2]]; const front = r > 0 ? 'R' : 'L'; p.feet[front] = [p.feet[front][0] + r * 0.6, ...p.feet[front].slice(1)]; p.shift = [p.shift[0] + r * 0.35, p.shift[1]]; p.side += r * 0.3; }
  }
  p.dance = STILL; return p;
}

// Half way (w 0..1) from one piece of a pose to another, legs first and hands last. A hand going round behind goes wide of the body
export function mix(a, b, w) {
  w = clamp(w, 0, 1);
  const out = {}, at = (part) => clamp(warp(w, LEAD[part] * 0.8), 0, 1), n = (x = 0, y = 0, t) => x + (y - x) * t, list = (x, y, t) => (x && y ? x.map((v, i) => n(v, y[i], t)) : (t < 0.5 ? x : y) ?? null);
  for (const part of PARTS) { const t = at(part); if (part === 'feet' || part === 'hands' || part === 'tool' || part === 'elbow') out[part] = { L: list(a[part]?.L, b[part]?.L, t), R: list(a[part]?.R, b[part]?.R, t) }; else out[part] = part === 'shift' ? list(a.shift ?? [0, 0], b.shift ?? [0, 0], t) : n(a[part], b[part], t); }
  for (const s of ['L', 'R']) if (a.hands?.[s] && b.hands?.[s]) { const round = Math.max(0, Math.abs(a.hands[s][2] - b.hands[s][2]) - 0.25) * 0.4 * Math.sin(Math.PI * w); out.hands[s][0] += s === 'R' ? round : -round; const step = Math.hypot(a.feet[s][0] - b.feet[s][0], a.feet[s][1] - b.feet[s][1]); out.feet[s][2] += Math.min(0.12, step * 0.35) * Math.sin(Math.PI * at('feet')); }
  out.dance = STILL; return out;
}

// The player's real hand takes over the hero's hand (w 0..1): at = fine.at(hand, ahead) in shoulder widths, line = fine.line(hand). hand: the HERO's hand. facing: true if the hero faces the camera (a mirror),
// false seen from behind (screen right is the hero's right). The hero's arm and thing go where the player's are; how far forward stays the form's
export function follow(pose, hand, at, w = 1, line, facing = false) {
  const q = clamp(w, 0, 1), s = facing ? -1 : 1, x = s * at.x * 0.36, y = 1.45 + at.y * 0.36, from = pose.hands?.[hand] ?? READY.hands[hand], hands = { ...pose.hands, [hand]: [from[0] + (x - from[0]) * q, from[1] + (y - from[1]) * q, Math.max(from[2], y > 1.68 ? 0.45 : from[2])] };
  if (!line) return { ...pose, hands };
  const was = pose.tool?.[hand] ?? READY.tool.R, to = unit(s * line.x, line.y, was[2] * 0.6 + 0.25), d = unit(was[0] + (to[0] - was[0]) * q, was[1] + (to[1] - was[1]) * q, was[2] + (to[2] - was[2]) * q); d[3] = was[3] ?? 0;
  return { ...pose, hands, tool: { ...pose.tool, [hand]: d } };
}
export const FORM_NAMES = ['ready', ...Object.keys(FORMS).filter((n) => !n.includes('.')), ...Object.keys(MADE).filter((n) => n !== 'ready')];
