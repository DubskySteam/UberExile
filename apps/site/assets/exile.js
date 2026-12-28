// The exile who casts Flicker Strike: bones with thick limbs, a hood, a torn cape and a blade. Points
// are pixels from the ground between the feet. Each pose is drawn once per colour and then stamped.
import { mix, TAU } from './stage.js';

const POSES = [
  // Lunge, blade low and forward.
  {
    head: [20, -84],
    neck: [12, -74],
    hip: [-8, -44],
    front: [
      [22, -34],
      [34, 0],
    ],
    back: [
      [-30, -24],
      [-54, 0],
    ],
    hand: [44, -56],
    tip: [108, -44],
    free: [-14, -58],
    cape: [
      [-34, -66],
      [-66, -44],
      [-46, -36],
      [-58, -18],
      [-28, -30],
    ],
  },
  // Down from above, both hands on the hilt.
  {
    head: [8, -92],
    neck: [2, -80],
    hip: [-4, -46],
    front: [
      [18, -28],
      [16, 0],
    ],
    back: [
      [-22, -28],
      [-40, -4],
    ],
    hand: [30, -92],
    tip: [72, -142],
    free: [26, -86],
    cape: [
      [-22, -84],
      [-60, -78],
      [-46, -60],
      [-64, -44],
      [-22, -36],
    ],
  },
  // Backhand, turning, blade behind.
  {
    head: [14, -80],
    neck: [6, -72],
    hip: [2, -42],
    front: [
      [30, -28],
      [22, 0],
    ],
    back: [
      [-18, -20],
      [-44, -6],
    ],
    hand: [-22, -74],
    tip: [-84, -104],
    free: [28, -56],
    cape: [
      [24, -60],
      [44, -30],
      [24, -34],
      [18, -12],
      [2, -32],
    ],
  },
  // Mid-leap, knees up.
  {
    head: [22, -98],
    neck: [14, -88],
    hip: [-6, -62],
    front: [
      [22, -60],
      [14, -34],
    ],
    back: [
      [-28, -48],
      [-54, -40],
    ],
    hand: [46, -84],
    tip: [104, -112],
    free: [2, -70],
    cape: [
      [-28, -86],
      [-68, -88],
      [-50, -68],
      [-72, -56],
      [-26, -52],
    ],
  },
];

export const POSE_COUNT = POSES.length;

const along = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** A limb through its joints, `thick` at the first one and `thin` at the last. */
function limb(g, thick, thin, ...joints) {
  for (let i = 1; i < joints.length; i++) {
    const [ax, ay] = joints[i - 1];
    const [bx, by] = joints[i];
    const ra = mix(thick, thin, (i - 1) / (joints.length - 1)) / 2;
    const rb = mix(thick, thin, i / (joints.length - 1)) / 2;
    const side = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
    g.beginPath();
    g.arc(bx, by, rb, side, side + Math.PI, true);
    g.arc(ax, ay, ra, side + Math.PI, side, true);
    g.closePath();
    g.fill();
  }
}

function cape(g, { neck, hip, cape: [shoulder, tail, notch, end, back] }) {
  g.beginPath();
  g.moveTo(neck[0] + 5, neck[1] - 3);
  g.quadraticCurveTo(shoulder[0], shoulder[1] - 6, ...tail);
  g.quadraticCurveTo(mix(tail[0], notch[0], 0.6), tail[1] + 6, ...notch);
  g.quadraticCurveTo(mix(notch[0], end[0], 0.5), notch[1] + 2, ...end);
  g.quadraticCurveTo(back[0] - 6, back[1] + 6, hip[0] + 4, hip[1] + 3);
  g.closePath();
  g.fill();
}

/** A deep hood with a trailing point; the face is a hole in it. */
function hood(g, [x, y]) {
  g.beginPath();
  g.moveTo(x - 24, y - 4);
  g.quadraticCurveTo(x - 8, y - 17, x + 5, y - 11);
  g.quadraticCurveTo(x + 13, y - 6, x + 11, y + 4);
  g.quadraticCurveTo(x + 6, y + 9, x + 3, y + 14);
  g.lineTo(x - 11, y + 14);
  g.quadraticCurveTo(x - 10, y + 2, x - 24, y - 4);
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.ellipse(x + 6.5, y + 1, 3.4, 6.2, -0.25, 0, TAU);
  g.fill();
  g.globalCompositeOperation = 'source-over';
}

function sword(g, [hx, hy], [tx, ty]) {
  const reach = Math.hypot(tx - hx, ty - hy);
  const nx = -(ty - hy) / reach;
  const ny = (tx - hx) / reach;
  g.beginPath();
  g.moveTo(hx + nx * 3.2, hy + ny * 3.2);
  g.lineTo(tx, ty);
  g.lineTo(hx - nx * 3.2, hy - ny * 3.2);
  g.closePath();
  g.fill();
  g.lineCap = 'round';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(hx + nx * 9, hy + ny * 9);
  g.lineTo(hx - nx * 9, hy - ny * 9);
  g.stroke();
}

function figure(g, pose, body, steel) {
  const { neck, hip, front, back, hand, free } = pose;
  g.fillStyle = body;
  cape(g, pose);
  for (const [[knee, foot], thigh] of [
    [back, 12],
    [front, 13],
  ]) {
    limb(g, thigh, 5, hip, knee, foot);
    limb(g, 6, 3.5, foot, [foot[0] + (foot === front[1] ? 11 : -5), foot[1] + 1]);
  }
  limb(g, 21, 13, along(neck, hip, 0.16), hip);
  limb(g, 9, 5, neck, [mix(neck[0], free[0], 0.6), free[1] + 2], free);
  const elbow = along(neck, hand, 0.5);
  limb(g, 10, 5.5, neck, [elbow[0], elbow[1] + 6], hand);
  hood(g, pose.head);
  g.fillStyle = steel;
  g.strokeStyle = steel;
  sword(g, hand, pose.tip);
}

const drawn = new Map();

function sprite(pose, body, steel) {
  const key = `${pose} ${body} ${steel}`;
  if (!drawn.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 400;
    const g = canvas.getContext('2d');
    g.setTransform(2, 0, 0, 2, 220, 330);
    figure(g, POSES[pose], body, steel);
    drawn.set(key, canvas);
  }
  return drawn.get(key);
}

/** Puts the exile on the ground at (x, y). `flip` faces them left. */
export function stamp(g, { pose, x, y, size, flip, body, steel = body, alpha = 1 }) {
  if (alpha <= 0.01) return;
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.scale(flip ? -size : size, size);
  g.drawImage(sprite(pose, body, steel), -110, -165, 240, 200);
  g.restore();
}
