import { prefersReducedMotion } from '../utils/constants';

const FINE_HOVER = '(hover: hover) and (pointer: fine)';

// Pointer-follow 3D tilt, eased frame by frame (the same lerp the Awards section uses) instead of
// one animation per mousemove. Listens on `host`, which never moves, and transforms `card`, so the
// hit area and the measured rect stay stable while the card is tilted.
// Off for touch/coarse pointers and for prefers-reduced-motion.
export default class PointerTilt {
	constructor(host, card, { max = 7, lift = 1.025, perspective = 1100, ease = 0.14 } = {}) {
		this.host = host;
		this.card = card;
		this.max = max;
		this.lift = lift;
		this.perspective = perspective;
		this.ease = ease;

		this.cur = { rx: 0, ry: 0, s: 1 };
		this.tgt = { rx: 0, ry: 0, s: 1 };
		this.pointer = null;
		this.rect = null;
		this.stale = true;
		this.active = false;
		this.raf = 0;

		this._enter = e => this._onEnter(e);
		this._move = e => this._onMove(e);
		this._leave = () => this._onLeave();
		this._invalidate = () => (this.stale = true);

		host.addEventListener('pointerenter', this._enter);
		host.addEventListener('pointermove', this._move);
		host.addEventListener('pointerleave', this._leave);
	}

	_enabled(e) {
		return e.pointerType === 'mouse' && window.matchMedia(FINE_HOVER).matches && !prefersReducedMotion();
	}

	_onEnter(e) {
		if (!this._enabled(e)) return;
		this.active = true;
		this.stale = true;
		this.pointer = { x: e.clientX, y: e.clientY };
		this.card.style.willChange = 'transform';
		// The page scrolls under a still pointer (Lenis), which moves the host without a pointermove.
		window.addEventListener('scroll', this._invalidate, { passive: true });
		window.addEventListener('resize', this._invalidate, { passive: true });
		this._wake();
	}

	_onMove(e) {
		if (!this.active) return;
		this.pointer = { x: e.clientX, y: e.clientY };
		this._wake();
	}

	_onLeave() {
		if (!this.active) return;
		this.active = false;
		this.pointer = null;
		window.removeEventListener('scroll', this._invalidate);
		window.removeEventListener('resize', this._invalidate);
		this.tgt = { rx: 0, ry: 0, s: 1 };
		this._wake();
	}

	_wake() {
		if (!this.raf) this.raf = requestAnimationFrame(() => this._tick());
	}

	_aim() {
		// One layout read per frame, and only after a scroll/resize/enter made the rect stale.
		if (this.stale) {
			this.rect = this.host.getBoundingClientRect();
			this.stale = false;
		}
		const { left, top, width, height } = this.rect;
		const nx = Math.max(-1, Math.min(1, ((this.pointer.x - left) / (width || 1)) * 2 - 1));
		const ny = Math.max(-1, Math.min(1, ((this.pointer.y - top) / (height || 1)) * 2 - 1));
		this.tgt = { rx: -ny * this.max, ry: nx * this.max, s: this.lift };
	}

	_tick() {
		this.raf = 0;
		if (this.active && this.pointer) this._aim();

		const c = this.cur;
		const t = this.tgt;
		c.rx += (t.rx - c.rx) * this.ease;
		c.ry += (t.ry - c.ry) * this.ease;
		c.s += (t.s - c.s) * this.ease;

		const settled =
			Math.abs(t.rx - c.rx) < 0.01 && Math.abs(t.ry - c.ry) < 0.01 && Math.abs(t.s - c.s) < 0.0005;

		if (settled && !this.active) {
			// Back at rest: hand the element back to normal rendering (crisp text, no compositor layer).
			this.cur = { rx: 0, ry: 0, s: 1 };
			this.card.style.transform = '';
			this.card.style.willChange = '';
			return;
		}

		this.card.style.transform =
			`perspective(${this.perspective}px) rotateX(${c.rx.toFixed(3)}deg) rotateY(${c.ry.toFixed(3)}deg) scale(${c.s.toFixed(4)})`;

		// While the pointer is held still on the card, there is nothing left to ease toward.
		if (!settled) this._wake();
	}

	destroy() {
		cancelAnimationFrame(this.raf);
		this.host.removeEventListener('pointerenter', this._enter);
		this.host.removeEventListener('pointermove', this._move);
		this.host.removeEventListener('pointerleave', this._leave);
		window.removeEventListener('scroll', this._invalidate);
		window.removeEventListener('resize', this._invalidate);
		this.card.style.transform = '';
		this.card.style.willChange = '';
	}
}
