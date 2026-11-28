// Background of the Hobbies intro: a rotating contact sheet of the owner's stills (content.js hobbiesSheet).
// Square frames with the 1px ink border on a slow helix behind the title, projected in JS and placed with
// transforms. Near frames are larger and sharp (up to .85), far ones shrink, blur and fade, so only 3–4 are
// ever present. Frames show in ink (greyscale); a pulled frame comes forward, grows and turns to colour.
// Phones (<= 650px): the first 6 frames as a flat ring between the tags and the headline.
// Drawing and hit-testing only: Hobbies.js owns the loop, the input and the scroll.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => {
	const x = clamp(t);
	return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;
const PHONE = 650;
const PHONE_FRAMES = 6;
const PULL_GROW = 0.35;
const PRESENT = 0.3; // opacity above which a frame counts as present (and catches hover)

export default class HobbiesSheet {
	constructor(back, front) {
		this.back = back;
		this.front = front;
		this.all = [...back.querySelectorAll('.hb-fr')].map(el => {
			const img = el.querySelector('img');
			const f = { el, img, slug: el.dataset.slug, pull: 0, ready: 0, loaded: 0, live: null, anchor: null, screen: null, fx: '' };
			// Nothing shows until its photo is decoded (no empty frames).
			const done = () => {
				if (f.loaded) return;
				f.loaded = performance.now();
				this.onReady?.();
			};
			if (img.complete && img.naturalWidth) done();
			else img.addEventListener('load', () => img.decode().catch(() => {}).then(done), { once: true });
			return f;
		});
		this.frames = this.all;
		this.held = -1;
		this.L = null;
	}

	// Images are lazy; start them once the intro is near.
	load() {
		this.all.forEach(f => (f.img.loading = 'eager'));
	}

	resize(W, H) {
		const small = W <= PHONE;
		this.frames = small ? this.all.slice(0, PHONE_FRAMES) : this.all;
		this.all.forEach(f => (f.el.hidden = !this.frames.includes(f)));
		const n = this.frames.length;
		this.L = small
			? // A flat ring seen from above: near frames low, far ones high and faint; clear of tags and headline.
				{ W, H, small, n, cx: W / 2, cy: H * 0.27, R: W * 0.29, turns: 1, span: 0, tilt: -0.42, fw: Math.round(W * 0.17), lens: 3 }
			: // 1.5 turns, so only the near arc is ever close; held in from the edges for wide margins.
				{ W, H, small, n, cx: W / 2, cy: H * 0.53, R: Math.min(W * 0.28, 420), turns: 1.5, span: H * 0.52, tilt: 0.14, fw: Math.round(clamp(W * 0.085, 92, 140)), lens: 4 };
		this.L.cam = this.L.R * this.L.lens;
		this.back.parentNode.style.setProperty('--hb-fw', `${this.L.fw}px`);
		if (this.held >= 0 && !this.frames[this.held]) this.held = -1;
	}

	// Frame k of the helix, projected. d: 0 far .. 1 near.
	_place(k, angle, tilt, yaw) {
		const L = this.L;
		const th = (k / L.n) * L.turns * TAU + angle + yaw;
		const x = L.R * Math.sin(th);
		const z = L.R * Math.cos(th);
		const y = L.span && L.n > 1 ? (k / (L.n - 1) - 0.5) * L.span : 0;
		const ct = Math.cos(tilt);
		const st = Math.sin(tilt);
		const yy = y * ct - z * st;
		const zz = y * st + z * ct;
		const s = L.cam / (L.cam - zz);
		return { x: L.cx + x * s, y: L.cy + yy * s, s, z: zz, d: clamp((zz / L.R + 1) / 2), turn: -Math.sin(th) * 24 };
	}

	// Pull frame k forward where it is (-1 releases). Clamped so the enlarged frame stays clear of the edges.
	hold(k) {
		if (k === this.held) return;
		this.held = k;
		const f = this.frames[k];
		if (!f?.live) return;
		const { W, H, fw, small } = this.L;
		const s = f.live.s;
		const half = (fw * s * (1 + PULL_GROW)) / 2 + 12;
		f.anchor = { x: clamp(f.live.x, half, W - half), y: clamp(f.live.y, half + 40, H * (small ? 0.62 : 0.84) - half), s };
	}

	// Topmost present frame under (x, y), in intro coordinates; the held frame keeps a little slack.
	hit(x, y) {
		let best = -1;
		let bz = -Infinity;
		this.frames.forEach((f, k) => {
			const sc = f.screen;
			if (!sc || (sc.op < PRESENT && k !== this.held)) return;
			const pad = k === this.held ? 6 : 0;
			if (Math.abs(x - sc.x) <= sc.half + pad && Math.abs(y - sc.y) <= sc.half + pad && sc.z > bz) {
				best = k;
				bz = sc.z;
			}
		});
		return best;
	}

	slugAt(k) {
		return this.frames[k]?.slug || null;
	}

	// One frame of the sheet. Returns true while a pull or fade-in is still easing.
	draw({ now, angle, tilt, yaw, grow = 1, instant = false }) {
		if (!this.L) return false;
		const { fw } = this.L;
		let busy = false;
		this.frames.forEach((f, k) => {
			const live = this._place(k, angle, tilt, yaw);
			f.live = live;
			const want = k === this.held ? 1 : 0;
			f.pull = instant ? want : lerp(f.pull, want, 0.14);
			if (Math.abs(f.pull - want) < 0.002) f.pull = want;
			else busy = true;
			f.ready = f.loaded ? (instant ? 1 : smooth((now - f.loaded) / 700)) : 0;
			if (f.loaded && f.ready < 1) busy = true;

			const p = f.pull;
			let op = 0.05 + 0.8 * live.d ** 2.4;
			let blur = (1 - live.d) * 3;
			let { x, y, s, turn } = live;
			if (p > 0) {
				const a = f.anchor || live;
				x = lerp(x, a.x, p);
				y = lerp(y, a.y, p);
				s = lerp(s, a.s, p) * (1 + PULL_GROW * p);
				turn = lerp(turn, 0, p);
				op = lerp(op, 1, p);
				blur = lerp(blur, 0, p);
			}
			const shown = op * f.ready * grow;
			f.screen = { x, y, half: (fw * s) / 2, z: live.z + p * 1e4, op: shown };

			// The pulled frame sits in the front layer (above the headline) until it has eased back.
			const host = p > 0.001 ? this.front : this.back;
			if (f.el.parentNode !== host) host.appendChild(f.el);

			f.el.style.transform = `translate3d(${(x - fw / 2).toFixed(1)}px, ${(y - fw / 2).toFixed(1)}px, 0) perspective(700px) rotateY(${turn.toFixed(2)}deg) scale(${s.toFixed(3)})`;
			f.el.style.opacity = shown.toFixed(3);
			f.el.style.zIndex = String(Math.round(f.screen.z) + 2000);
			// Filters change in steps, so they repaint rarely: depth blur, and ink until pulled.
			const b = Math.round(blur * 2) / 2;
			const g = Math.round((1 - p) * 4) / 4;
			const fx = `${b ? `blur(${b}px)` : ''} ${g ? `grayscale(${g})` : ''}`.trim();
			if (fx !== f.fx) {
				f.img.style.filter = fx;
				f.fx = fx;
			}
		});
		return busy;
	}
}
