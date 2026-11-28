// Background of the Hobbies intro: hairline photo frames on a slow 3D helix behind the title.
// Same family as the Awards tunnel and the Work floor (1px ink, perspective, steered by the pointer),
// drawn on one canvas because every frame carries its own depth opacity and a few are hatched (the
// site's empty-media hatch). Depth reads as opacity only: strokes, no fills, no shadows.
// Drawing only: Hobbies.js owns the loop and passes angle / tilt / grow each frame.

const N = 28; // frames on the helix
const TURNS = 2.6;
const TAU = Math.PI * 2;
const RATIOS = [
	[1, 1.3],
	[1.35, 1],
	[1, 1],
	[1, 1.45],
	[1.5, 1],
];
const HATCHED = new Set([5, 13, 22]);
const SPINE = 240; // samples of the faint guide curve
const INK = '0,0,0';
const ORANGE = '251,111,62';
const FONT = "'GT-America-Mono-Regular', monospace";
const CORNERS = [
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1],
];

export default class HobbiesHelix {
	constructor(canvas) {
		this.canvas = canvas;
		this.ctx = canvas.getContext('2d');
		this.w = 0;
		this.h = 0;
		this.key = '';
		this.frames = Array.from({ length: N }, (_, i) => ({
			i,
			th: (i / N) * TURNS * TAU,
			ratio: RATIOS[(i * 7) % RATIOS.length],
			label: i % 4 === 1 ? String(i + 1).padStart(2, '0') : null,
			hatched: HATCHED.has(i),
		}));
	}

	resize(w, h, dpr) {
		this.w = w;
		this.h = h;
		this.canvas.width = Math.round(w * dpr);
		this.canvas.height = Math.round(h * dpr);
		this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		// Geometry that only depends on the box.
		this.R = Math.min(w * 0.36, 540);
		this.span = h * 1.15;
		this.cam = this.R * 3.2;
		// Frames shrink a little on narrow screens so the helix stays texture around the headline.
		const base = w < 650 ? Math.max(26, w * 0.085) : Math.max(34, Math.min(w, h) * 0.1);
		this.frames.forEach(f => {
			f.hw = (base * f.ratio[0]) / 2;
			f.hh = (base * f.ratio[1]) / 2;
			f.y = (f.i / (N - 1) - 0.5) * this.span;
		});
		this.key = '';
	}

	// angle: rotation about the vertical axis (rad). tilt: look-down angle (rad). grow: 0..1 entrance.
	draw({ angle, tilt, grow = 1 }) {
		const { ctx, w, h } = this;
		if (!w || !h) return;
		const key = `${angle.toFixed(4)}|${tilt.toFixed(4)}|${grow.toFixed(3)}`;
		if (key === this.key) return;
		this.key = key;

		ctx.clearRect(0, 0, w, h);
		if (grow <= 0.001) return;

		const R = this.R * (0.7 + 0.3 * grow);
		const cam = this.cam;
		const cx = w / 2;
		const cy = h / 2;
		const ct = Math.cos(tilt);
		const st = Math.sin(tilt);
		// Tilt about X, then perspective. Returns [sx, sy, scale, depth].
		const project = (x, y, z) => {
			const yy = y * ct - z * st;
			const zz = y * st + z * ct;
			const s = cam / (cam - zz);
			return [cx + x * s, cy + yy * s, s, zz];
		};

		ctx.lineWidth = 1;

		// Faint guide curve through the frame centres.
		ctx.beginPath();
		for (let k = 0; k <= SPINE; k++) {
			const u = k / SPINE;
			const th = u * TURNS * TAU + angle;
			const [x, y] = project(R * Math.sin(th), (u - 0.5) * this.span, R * Math.cos(th));
			if (k) ctx.lineTo(x, y);
			else ctx.moveTo(x, y);
		}
		ctx.strokeStyle = `rgba(${INK},${(0.08 * grow).toFixed(3)})`;
		ctx.stroke();

		// Frames, back to front. Each sits in the plane tangent to the cylinder, facing out.
		const list = this.frames.map(f => {
			const th = f.th + angle;
			const s = Math.sin(th);
			const c = Math.cos(th);
			const pts = CORNERS.map(([u, v]) => project(R * s + c * u * f.hw, f.y + v * f.hh, R * c - s * u * f.hw));
			return { f, pts, z: project(R * s, f.y, R * c)[3] };
		});
		list.sort((a, b) => a.z - b.z);

		for (const { f, pts, z } of list) {
			const d = Math.min(1, Math.max(0, (z / R + 1) / 2)); // 0 back .. 1 front
			const alpha = (0.07 + d * d * 0.5) * grow;
			ctx.beginPath();
			pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
			ctx.closePath();
			ctx.strokeStyle = `rgba(${INK},${alpha.toFixed(3)})`;
			ctx.stroke();

			if (f.hatched) this._hatch(pts, alpha * 0.6);

			if (f.label && d > 0.55) {
				const [x, y, s] = pts[3];
				ctx.font = `${Math.round(Math.max(9, 10 * s))}px ${FONT}`;
				ctx.fillStyle = `rgba(${INK},${Math.min(1, alpha * 1.1).toFixed(3)})`;
				ctx.fillText(f.label, x, y + 12 * s);
			}
		}

		// The one orange: a small square on the frontmost frame's top-right corner.
		const [fx, fy] = list[list.length - 1].pts[1];
		ctx.fillStyle = `rgba(${ORANGE},${(0.9 * grow).toFixed(3)})`;
		ctx.fillRect(Math.round(fx) - 7, Math.round(fy) + 3, 4, 4);
	}

	_hatch(pts, alpha) {
		const { ctx } = this;
		const xs = pts.map(p => p[0]);
		const ys = pts.map(p => p[1]);
		const x0 = Math.min(...xs);
		const x1 = Math.max(...xs);
		const y0 = Math.min(...ys);
		const y1 = Math.max(...ys);
		const hgt = y1 - y0;
		ctx.save();
		ctx.clip(); // current path is the frame
		ctx.beginPath();
		for (let q = x0 - hgt; q < x1; q += 7) {
			ctx.moveTo(q, y1);
			ctx.lineTo(q + hgt, y0);
		}
		ctx.strokeStyle = `rgba(${INK},${alpha.toFixed(3)})`;
		ctx.stroke();
		ctx.restore();
	}
}
