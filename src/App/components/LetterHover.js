// Letter-split hover for big display words, the same model as the Work title: the letters nearest
// the pointer step forward in depth and turn toward it, with a gaussian falloff, eased frame by frame.
// The parent needs `perspective` (CSS) and each letter `display: inline-block`. Sleeps when settled.
// Off for coarse pointers and for prefers-reduced-motion.
import { prefersReducedMotion } from '../utils/constants';

export default class LetterHover {
	constructor(word, { depth = 80, turn = 12, spread = 0.12 } = {}) {
		this.word = word;
		this.letters = [...word.querySelectorAll('.hb-l, [data-letter]')];
		this.depth = depth;
		this.turn = turn;
		this.spread = spread;
		this.px = null;
		this.amt = 0;
		this.raf = 0;
		this.centers = null;
		this.last = this.letters.map(() => ['', '']);

		if (prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

		this._move = e => this._onMove(e);
		this._leave = () => this._onLeave();
		word.addEventListener('pointermove', this._move);
		word.addEventListener('pointerleave', this._leave);
	}

	_measure() {
		// Letter centres as a fraction of the word, measured untransformed (translate/rotate are reset first).
		this.letters.forEach(l => {
			l.style.translate = '';
			l.style.rotate = '';
		});
		this.last = this.letters.map(() => ['', '']);
		const w = this.word.offsetWidth || 1;
		this.centers = this.letters.map(l => (l.offsetLeft + l.offsetWidth / 2) / w - 0.5);
	}

	_onMove(e) {
		if (!this.centers) this._measure();
		const r = this.word.getBoundingClientRect();
		this.px = (e.clientX - r.left) / (r.width || 1) - 0.5;
		this._wake();
	}

	_onLeave() {
		this.px = null;
		// Centres are cleared once the letters settle; a leave with nothing to ease back (no move since)
		// must not start a frame that reads them (it threw "null is not an object" on this.centers[i]).
		if (this.centers) this._wake();
	}

	_wake() {
		if (!this.raf) this.raf = requestAnimationFrame(() => this._tick());
	}

	_tick() {
		this.raf = 0;
		const target = this.px === null ? 0 : 1;
		this.amt += (target - this.amt) * 0.12;
		const s2 = 2 * this.spread * this.spread;
		this.letters.forEach((l, i) => {
			const dx = this.centers[i] - (this.px ?? 0);
			const g = Math.exp(-(dx * dx) / s2);
			const tr = `0 0 ${(g * this.depth * this.amt).toFixed(1)}px`;
			const ro = `0 1 0 ${(Math.max(-this.turn, Math.min(this.turn, -dx * 22)) * this.amt).toFixed(2)}deg`;
			const prev = this.last[i];
			if (prev[0] !== tr) l.style.translate = prev[0] = tr;
			if (prev[1] !== ro) l.style.rotate = prev[1] = ro;
		});
		if (this.px !== null || this.amt > 0.002) this._wake();
		else {
			this.amt = 0;
			this.centers = null; // re-measure next time (layout may have changed)
		}
	}
}
