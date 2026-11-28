import '../css/hobbies.css';
import App from '../App';
import LetterHover from '../components/LetterHover';
import HobbiesSheet from '../components/HobbiesSheet';
import { bezier, prefersReducedMotion } from '../utils/constants';

// Hobbies (010–012). Three rooms, one interaction per kind of media:
//  - rolodex (Viola, photos): the front card tips forward on its bottom hinge, the rest wait in a receding stack.
//  - film (Gym, clips): a 35mm strip is pulled through a fixed gate; frames settle in the gate, the one in it plays.
//  - cards (Tennis, both): a fanned hand; cards turn over in turn as you scroll, or by hand (buttons).
// Every room is a tall track with a sticky stage; its state is derived from scroll position each frame
// (never accumulated), eased with the site's lerp. One rAF loop runs only while a room is on screen.
// Not a Section subclass on purpose: Section locks the scroll to the section top on enter, which a
// tall scrolling section must not do (Projects is built the same way).
// Reduced motion: no loop, no hover, CSS turns each room into a still layout. Nothing plays until asked:
// film clips get native controls; card clips (inside the card buttons, where controls cannot nest) play
// from the room's Rec/Paused button.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => {
	const x = clamp(t);
	return x * x * (3 - 2 * x);
};
// Close to the shared bezier (0.76, 0, 0.24, 1): ease-in-out quart.
const inOut = t => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const pad = n => String(n).padStart(2, '0');
const FINE_HOVER = '(hover: hover) and (pointer: fine)';
// Contact sheet: idle drift after the last scroll or pointer move, then it eases to a stop and the loop
// sleeps (motion never runs on its own for more than 5 s).
const DRIFT_HOLD = 3000;
const DRIFT_FADE = 1500;
const DRIFT_SPEED = 0.11; // rad/s
const SHEET_ANGLE = 0.3; // starting turn (the reduced-motion pose uses SHEET_STILL)
const SHEET_STILL = 0.55;
const timecode = s => `00:00:${pad(Math.floor(s) % 60)}`;
// A card is face down (its clip hidden) once its button reads pressed: set by scroll, by hand, or reduced motion.
const faceDownBtn = btn => btn?.getAttribute('aria-pressed') === 'true';

export default class Hobbies {
	constructor(element) {
		this.el = element;
		if (!this.el) return;

		this.app = new App();
		this.reduced = prefersReducedMotion();
		this.paused = this.reduced; // clips roll unless reduced motion (then the visitor presses play)
		this.raf = 0;
		this.last = performance.now();

		this.rooms = [...this.el.querySelectorAll('[data-hb-room]')].map(el => this._room(el));
		this.intro = this._intro(this.el.querySelector('.hb-intro'));
		this.recButtons = [...this.el.querySelectorAll('[data-hb-rec]')];

		if (!this.reduced) {
			this.el.classList.add('is-armed');
			this.el.querySelectorAll('[data-hb-letters]').forEach(w => new LetterHover(w));
		}

		this._bindRec();
		this._bindCards();
		this._observe();
		this._measure();
		this._syncRec();

		this._onResize = () => this._measure();
		window.addEventListener('resize', this._onResize, { passive: true });
		if (this.intro) {
			window.addEventListener(
				'scroll',
				() => {
					// A frame pulled by touch goes back once the page moves.
					if (this.intro.touchHeld) this._hold(-1);
					this._nudge();
				},
				{ passive: true }
			);
		}
		// Measure again whenever the measured boxes change size. The built page loads its stylesheet after this
		// script, so the first _measure can run before the CSS applies (Safari, uncached): the film frames then
		// read as full-width blocks, the gate blows up to the page width and the strip never moves.
		this._ro = new ResizeObserver(() => this._measure());
		this.rooms.forEach(r => {
			this._ro.observe(r.el);
			if (r.strip) this._ro.observe(r.strip);
			const hand = r.el.querySelector('.hb-hand');
			if (hand) this._ro.observe(hand);
		});
		if (this.intro) this._ro.observe(this.intro.el); // the contact sheet is sized in _measure too
		document.addEventListener('visibilitychange', () => {
			this.rooms.forEach(r => this._syncClips(r));
			if (!document.hidden) this._wake();
		});
	}

	// ---- setup ------------------------------------------------------------

	_room(el) {
		const room = {
			el,
			mode: el.dataset.hbRoom,
			count: el.querySelector('[data-hb-count]'),
			clips: [...el.querySelectorAll('[data-clip]')].map(c => ({ el: c, video: c.querySelector('video'), tc: c.querySelector('.hb-tc b'), t: 0, live: false, inFrame: false })),
			active: false,
			u: null,
			current: -1,
		};
		if (room.mode === 'rolodex') room.cards = [...el.querySelectorAll('.hb-card')];
		if (room.mode === 'film') {
			room.film = el.querySelector('[data-hb-film]');
			room.strip = el.querySelector('[data-hb-strip]');
			room.frames = [...room.strip.children];
			room.frameNo = el.querySelector('[data-hb-frame]');
			room.gate = el.querySelector('.hb-gate');
			room.ue = null; // eased frame position (index units)
		}
		if (room.mode === 'cards') {
			room.items = [...el.querySelectorAll('.hb-flip')].map(li => ({
				li,
				btn: li.querySelector('.hb-flip-btn'),
				inner: li.querySelector('.hb-flip-in'),
				clip: room.clips.find(c => li.contains(c.el)) || null,
				manual: 0, // turned by hand, against the scroll; cleared when the scroll turns the next card
				shown: 0,
				lift: 0,
				hover: false,
				pressed: null,
			}));
		}
		// Clip index per frame/card for the film and card rooms.
		room.clipAt = i => {
			const host = room.mode === 'film' ? room.frames[i] : room.items?.[i]?.li;
			return host ? room.clips.find(c => host.contains(c.el)) || null : null;
		};
		return room;
	}

	_intro(el) {
		const back = el?.querySelector('[data-hb-sheet]');
		const front = el?.querySelector('[data-hb-sheet-front]');
		if (!back || !front) return null;
		const intro = {
			el,
			sheet: new HobbiesSheet(back, front),
			active: false,
			drift: 0, // accumulated idle drift (rad)
			px: 0, // pointer, -1..1, eased and target
			py: 0,
			tx: 0,
			ty: 0,
			revealAt: null,
			input: 0, // time of the last scroll or pointer move
			touchHeld: false,
		};
		intro.sheet.onReady = () => this._sheetStill();
		const local = e => {
			const r = el.getBoundingClientRect();
			return [e.clientX - r.left, e.clientY - r.top];
		};

		// Hover (mouse): the frame under the pointer comes forward; the whole sheet leans toward the pointer.
		// Neither sheet layer takes pointer events, so the text and anything clickable stay usable.
		el.addEventListener('pointermove', e => {
			if (e.pointerType !== 'mouse') return;
			if (!this.reduced && window.matchMedia(FINE_HOVER).matches) {
				intro.tx = (e.clientX / window.innerWidth) * 2 - 1;
				intro.ty = (e.clientY / window.innerHeight) * 2 - 1;
			}
			intro.touchHeld = false;
			this._hold(intro.sheet.hit(...local(e)));
			this._nudge();
		});
		el.addEventListener('pointerleave', e => {
			if (e.pointerType !== 'mouse') return;
			intro.tx = 0;
			intro.ty = 0;
			this._hold(-1);
			this._nudge();
		});
		// Click: the mouse goes to that hobby's room; touch pulls the frame first, a second tap goes.
		el.addEventListener('click', e => {
			const k = intro.sheet.hit(...local(e));
			const touch = e.pointerType && e.pointerType !== 'mouse';
			if (k < 0) {
				if (touch) this._hold(-1);
				return;
			}
			if (touch && k !== intro.sheet.held) {
				intro.touchHeld = true;
				this._hold(k);
				return;
			}
			const room = document.getElementById(`hobbies-${intro.sheet.slugAt(k)}`);
			if (room) this.app.scroll.scrollTo(room, { immediate: this.reduced });
		});
		return intro;
	}

	_measure() {
		if (this.intro) {
			// Layout reads happen here (load and resize), never in the loop.
			const { el, sheet } = this.intro;
			sheet.resize(el.clientWidth, el.clientHeight);
			this._sheetStill();
		}
		this.rooms.forEach(r => {
			if (r.mode === 'film') {
				// Frames can differ in width (each follows its media), so centre on measured positions
				// (offsetLeft is layout, unaffected by the strip's transform).
				r.centers = r.frames.map(f => f.offsetLeft + f.offsetWidth / 2);
				r.widths = r.frames.map(f => f.offsetWidth);
				r.gw = null;
			}
			if (r.mode === 'film' || r.mode === 'rolodex') {
				// Share of the track spent resting on the first item on arrival (the CSS adds that much height).
				const span = r.el.offsetHeight - window.innerHeight;
				r.lead = span > 0 ? clamp((0.7 * window.innerHeight) / span, 0, 0.4) : 0;
			}
			if (r.mode === 'cards') {
				r.cw = r.items[0]?.li.offsetWidth || 240;
				r.handW = r.el.querySelector('.hb-hand')?.clientWidth || r.cw * 4;
			}
		});
		this._wake();
	}

	_observe() {
		// Reveal each stage (and the intro) once, as it arrives.
		const reveal = new IntersectionObserver(
			entries =>
				entries.forEach(e => {
					if (!e.isIntersecting) return;
					reveal.unobserve(e.target);
					this._reveal(e.target);
				}),
			{ threshold: 0.2 }
		);
		this.el.querySelectorAll('[data-hb-reveal]').forEach(t => reveal.observe(t));

		// Run the loop only for rooms on screen.
		const active = new IntersectionObserver(entries =>
			entries.forEach(e => {
				if (this.intro && e.target === this.intro.el) {
					this.intro.active = e.isIntersecting;
					this._wake();
					return;
				}
				const room = this.rooms.find(r => r.el === e.target);
				room.active = e.isIntersecting;
				// Both ways: leaving pauses the room's clip, coming back resumes it (the frame or card in
				// hand may be unchanged, so _count would not resync it).
				this._syncClips(room);
				this._wake();
			})
		);
		this.rooms.forEach(r => active.observe(r.el));
		if (this.intro) active.observe(this.intro.el);

		// Attach clip sources a screen ahead (markup ships them as data-src, so nothing downloads at load).
		const near = new IntersectionObserver(
			entries =>
				entries.forEach(e => {
					if (!e.isIntersecting) return;
					near.unobserve(e.target);
					if (this.intro && e.target === this.intro.el) {
						this.intro.sheet.load();
						return;
					}
					const room = this.rooms.find(r => r.el === e.target);
					room.clips.forEach(c => this._attach(c));
					this._syncClips(room);
				}),
			{ rootMargin: '100% 0px' }
		);
		this.rooms.forEach(r => r.clips.length && near.observe(r.el));
		if (this.intro) near.observe(this.intro.el);

		// Cards: each clip card plays while it is in frame (at least half of it on screen) and face up, from
		// the start every time it comes into frame; nothing plays (or runs down) before the visitor gets there.
		const inFrame = new IntersectionObserver(
			entries =>
				entries.forEach(e => {
					const room = this.rooms.find(r => r.el.contains(e.target));
					const it = room.items.find(i => i.li === e.target);
					it.clip.inFrame = e.isIntersecting;
					this._syncClips(room);
				}),
			{ threshold: 0.5 }
		);
		this.rooms.filter(r => r.mode === 'cards').forEach(r => r.items.forEach(it => it.clip && inFrame.observe(it.li)));
	}

	_attach(clip) {
		const v = clip.video;
		if (!v || !v.dataset.src) return;
		v.src = v.dataset.src;
		v.removeAttribute('data-src');
		v.preload = 'metadata';
		if (this.reduced) {
			if (!clip.el.closest('button')) v.controls = true;
			// No loop runs under reduced motion, so the timecode follows the clip's own clock.
			if (clip.tc) v.addEventListener('timeupdate', () => (clip.tc.textContent = timecode(v.currentTime)));
		}
	}

	_bindRec() {
		this.recButtons.forEach(b =>
			b.addEventListener('click', () => {
				this.paused = !this.paused;
				this._syncRec();
				this.rooms.forEach(r => this._syncClips(r));
			})
		);
	}

	_syncRec() {
		this.recButtons.forEach(b => {
			b.setAttribute('aria-pressed', String(this.paused));
			b.setAttribute('aria-label', this.paused ? 'Play clips' : 'Pause clips');
			b.querySelector('span').textContent = this.paused ? 'Paused' : 'Rec';
		});
	}

	_bindCards() {
		this.rooms
			.filter(r => r.mode === 'cards')
			.forEach(r =>
				r.items.forEach(it => {
					it.btn.addEventListener('click', () => {
						it.manual = it.manual ? 0 : 1;
						if (this.reduced) {
							// No motion: the button simply swaps to the other face.
							it.btn.setAttribute('aria-pressed', String(!!it.manual));
							this._syncClips(r);
							return;
						}
						this._wake();
					});
					// Hover only lifts the card (and brings it forward); it never changes which clip plays, so
					// sweeping the pointer across the fan does not start, stop and rewind clips.
					const on = () => ((it.hover = true), this._wake());
					const off = () => ((it.hover = false), this._wake());
					it.btn.addEventListener('pointerenter', on);
					it.btn.addEventListener('pointerleave', off);
					it.btn.addEventListener('focus', on);
					it.btn.addEventListener('blur', off);
				})
			);
	}

	// ---- reveal (site timing: shared bezier, 800–900ms, 40ms letter stagger) ----

	_reveal(target) {
		if (this.reduced) return;
		target.classList.add('is-revealed');
		if (this.intro && target === this.intro.el) {
			this.intro.revealAt = performance.now();
			this._nudge();
		}
		const letters = target.querySelectorAll('.hb-l');
		letters.forEach((l, i) => {
			l.animate([{ transform: 'translateY(105%)' }, { transform: 'translateY(0)' }], {
				duration: 900,
				delay: i * 40,
				easing: bezier,
				fill: 'backwards',
			});
		});
		target.querySelectorAll('.hb-rise').forEach((el, i) => {
			el.animate(
				[
					{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(24px)' },
					{ clipPath: 'inset(0 0 -10% 0)', transform: 'translateY(0)' },
				],
				{ duration: 800, delay: 200 + i * 80, easing: bezier, fill: 'backwards' }
			);
		});
		// Unmask the letters once they have risen, so the hover can bring them forward unclipped.
		setTimeout(() => target.classList.add('is-unmasked'), 900 + letters.length * 40);
	}

	// ---- loop ------------------------------------------------------------

	_wake() {
		if (this.reduced || this.raf || document.hidden) return;
		if (!this.rooms.some(r => r.active) && !this.intro?.active) return;
		this.raf = requestAnimationFrame(t => this._tick(t));
	}

	_tick(now) {
		this.raf = 0;
		const dt = Math.min(0.1, (now - this.last) / 1000);
		this.last = now;
		let busy = false;
		if (this.intro?.active) busy = this._sheet(now, dt) || busy;
		this.rooms.forEach(r => {
			if (!r.active) return;
			const p = this._progress(r.el);
			if (r.mode === 'rolodex') this._rolodex(r, p);
			if (r.mode === 'film') this._film(r, p);
			if (r.mode === 'cards') this._cards(r, p);
			this._timecodes(r, dt);
			busy = true;
		});
		if (busy) this._wake();
	}

	// ---- contact sheet (intro background) ----

	// A scroll or pointer move restarts the idle drift and wakes the loop.
	_nudge() {
		if (!this.intro || this.reduced) return;
		this.intro.input = performance.now();
		if (this.intro.active) this._wake();
	}

	_hold(k) {
		const it = this.intro;
		if (k === it.sheet.held) return;
		it.sheet.hold(k);
		if (k < 0) it.touchHeld = false;
		it.el.style.cursor = k >= 0 ? 'pointer' : '';
		this._sheetStill();
	}

	// Reduced motion: one still pose, redrawn only when something changes (a frame loads or is pulled).
	// Otherwise just wake the loop.
	_sheetStill() {
		if (!this.intro) return;
		if (!this.reduced) {
			this._wake();
			return;
		}
		if (this.stillRaf) return;
		this.stillRaf = requestAnimationFrame(now => {
			this.stillRaf = 0;
			this.intro.sheet.draw({ now, angle: SHEET_STILL, tilt: this.intro.sheet.L?.tilt ?? 0.14, yaw: 0, instant: true });
		});
	}

	// Returns true while anything is still moving, so the loop can sleep once the sheet settles.
	_sheet(now, dt) {
		const it = this.intro;
		const idle = now - it.input;
		const drift = DRIFT_SPEED * (1 - smooth((idle - DRIFT_HOLD) / DRIFT_FADE));
		it.drift += drift * dt;
		it.px += (it.tx - it.px) * 0.07;
		it.py += (it.ty - it.py) * 0.07;
		// Pointer parallax: the whole helix leans a few degrees toward the cursor.
		const base = it.sheet.L?.tilt ?? 0.14;
		const g = it.revealAt === null ? 0 : clamp((now - it.revealAt) / 1100);
		const easing = it.sheet.draw({ now, angle: SHEET_ANGLE + it.drift, tilt: base + it.py * 0.06, yaw: it.px * 0.07, grow: inOut(g) });

		const settled =
			drift < 1e-4 && Math.abs(it.tx - it.px) < 1e-3 && Math.abs(it.ty - it.py) < 1e-3 && (g === 1 || it.revealAt === null) && !easing;
		return !settled;
	}

	_progress(track) {
		const rect = track.getBoundingClientRect();
		const span = rect.height - window.innerHeight;
		return span > 0 ? clamp(-rect.top / span) : 0;
	}

	_count(r, i) {
		if (r.current === i) return;
		r.current = i;
		r.count.textContent = pad(i + 1);
		if (r.frameNo) r.frameNo.textContent = pad(i + 1);
		this._syncClips(r);
	}

	_rolodex(r, p) {
		const n = r.cards.length;
		// Same pacing as the strip: an arrival rest on card 1, then each card stands upright for a while
		// (a plateau around each index) before the next one tips forward.
		const q = clamp((p - r.lead) / (1 - r.lead));
		const raw = clamp(q * (n - 1 + 0.6) - 0.3, 0, n - 1);
		const k0 = Math.floor(raw);
		const target = Math.min(n - 1, k0 + smooth((raw - k0 - 0.25) / 0.5));
		r.u = r.u === null ? target : r.u + (target - r.u) * 0.14;
		r.cards.forEach((c, k) => {
			const f = clamp(r.u - k);
			const d = Math.max(0, k - r.u); // waiting: up and back
			const done = Math.max(0, r.u - k - 1); // turned: a slim pile in front
			c.style.transform = `translate3d(0, ${(-d * 18 + done * 3).toFixed(1)}px, ${(-d * 52 + done * 2).toFixed(1)}px) rotateX(${(-f * 102).toFixed(2)}deg)`;
			c.style.opacity = d > 3.5 || done > 2.5 ? 0 : 1;
			c.style.zIndex = String(100 - k);
		});
		this._count(r, Math.min(n - 1, Math.floor(r.u + 0.5)));
	}

	_film(r, p) {
		const n = r.frames.length;
		// Arrival: the first frame rests in the gate (and its clip plays) for the first r.lead of the
		// track, about 70% of a screen, before the strip starts to wind. The rest keeps its pacing.
		const q = clamp((p - r.lead) / (1 - r.lead));
		// Frames settle in the gate (a plateau around each index), then the strip winds on.
		const raw = clamp(q * (n - 1 + 0.6) - 0.3, 0, n - 1);
		const k = Math.floor(raw);
		const u = Math.min(n - 1, k + smooth((raw - k - 0.25) / 0.5));
		r.ue = r.ue === null ? u : r.ue + (u - r.ue) * 0.16;
		// Centre and gate width are both read at the eased position, so they move as one.
		const k0 = Math.min(n - 1, Math.floor(r.ue));
		const k1 = Math.min(n - 1, k0 + 1);
		const t = r.ue - k0;
		const center = r.centers[k0] + (r.centers[k1] - r.centers[k0]) * t;
		const x = r.film.clientWidth / 2 - center;
		r.strip.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
		const gw = r.widths[k0] + (r.widths[k1] - r.widths[k0]) * t + 28;
		if (r.gw === null || Math.abs(gw - r.gw) > 0.25) {
			r.gate.style.width = `${gw.toFixed(1)}px`;
			r.gw = gw;
		}
		this._count(r, Math.round(u));
	}

	_cards(r, p) {
		const n = r.items.length;
		// Each card's turn, from scroll alone (the fan and pacing as first built: cards turn over in turn).
		const byScroll = k => smooth(clamp(p * (n + 0.6) - k - 0.3));
		// Cards turned by hand are a peek: once the scroll turns the next card, they go back to the scroll's
		// side (none left face up, stranded under the turned pile).
		let scrollHand = 0;
		while (scrollHand < n && byScroll(scrollHand) >= 0.5) scrollHand++;
		if (r.scrollHand !== undefined && scrollHand !== r.scrollHand) r.items.forEach(it => (it.manual = 0));
		r.scrollHand = scrollHand;

		let next = n; // the first card still face up is the one "in hand"
		let turned = false;
		// Fan spacing: overlap 28% of a card, tighter if the hand would not fit its column.
		const spread = Math.min(r.cw * 0.72, (r.handW - r.cw * 1.2) / Math.max(1, n - 1));
		r.items.forEach((it, k) => {
			let f = byScroll(k);
			if (it.manual) f = 1 - f;
			it.shown += (f - it.shown) * 0.16;
			it.lift += ((it.hover ? 1 : 0) - it.lift) * 0.2;
			if (it.shown < 0.5 && next === n) next = k;
		});
		r.items.forEach((it, k) => {
			const pos = k - (n - 1) / 2;
			// The card itself (and so its button, the hit area) only ever sits in its slot in the fan.
			it.li.style.transform = `translate(-50%, -50%) translate3d(${(pos * spread).toFixed(1)}px, ${(Math.abs(pos) * 16).toFixed(1)}px, 0) rotate(${(pos * 5).toFixed(2)}deg)`;
			// The hover lift moves the faces, not the button: a pointer near a card's edge cannot make the card
			// lift away from under it, drop back and lift again (the flicker).
			it.inner.style.transform = `translate3d(0, ${(-it.lift * 16).toFixed(1)}px, 0) rotateY(${(it.shown * 180).toFixed(2)}deg)`;
			// Stacking: a hovered card, then cards turned by hand, then the card in hand (its media never covered),
			// then turned cards (the latest uppermost) over the unturned ones (the next uppermost).
			it.li.style.zIndex = String(it.hover ? 200 : it.manual ? 150 + k : k === next ? 120 : it.shown > 0.5 ? 100 + k : 50 - k);
			const pressed = it.shown > 0.5;
			if (pressed !== it.pressed) {
				it.pressed = pressed;
				it.btn.setAttribute('aria-pressed', String(pressed));
				turned = true;
			}
		});
		this._count(r, Math.min(n - 1, next));
		if (turned) this._syncClips(r); // the last card turns without the count changing
	}

	// ---- clips -------------------------------------------------------------

	// Which clips play: in the film strip, the frame in the gate (one at a time); in the hand, every face-up
	// clip card that is in frame. Reduced motion: nothing until the visitor presses play (film clips use
	// controls; card clips all play from the Rec button). A face-down card's clip never plays.
	_syncClips(r) {
		const liveClip = r.mode === 'film' ? r.clipAt(r.current) : null;
		const faceDown = c => faceDownBtn(c.el.closest('.hb-flip-btn'));
		r.clips.forEach(c => {
			const on = r.mode === 'cards' ? this.reduced || c.inFrame : c === liveClip;
			const chosen = on && !faceDown(c);
			const live = chosen && r.active && !this.paused && !document.hidden;
			c.live = live;
			c.el.classList.toggle('is-live', live);
			const v = c.video;
			if (!v || !v.currentSrc) return;
			if (live) {
				v.play().catch(() => {});
				return;
			}
			v.pause();
			// A clip no longer on show (another frame in the gate, another card in hand, its card face down)
			// goes back to its first frame, the poster: nothing sits frozen mid-clip in the strip or the fan,
			// and it starts from the top the next time it is on show. Pausing (button, leaving the room,
			// another tab) keeps the place.
			if (!chosen && v.currentTime > 0) {
				v.currentTime = 0;
				c.t = 0;
				if (c.tc) c.tc.textContent = timecode(0);
			}
		});
		const rolling = this.rooms.some(room => room.clips.some(c => c.live));
		this.recButtons.forEach(b => b.classList.toggle('is-rolling', rolling));
	}

	_timecodes(r, dt) {
		r.clips.forEach(c => {
			if (!c.live || !c.tc) return;
			if (c.video && c.video.currentSrc) c.t = c.video.currentTime;
			else c.t += dt; // placeholder frame: a running counter stands in for the clip
			const text = timecode(c.t);
			if (c.tc.textContent !== text) c.tc.textContent = text;
		});
	}
}
