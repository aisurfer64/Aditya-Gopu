// Single source of truth for the Work + Projects sections.
// Rendered to HTML at build time (vite.config.js `context`) and read at runtime by the detail overlay.
// All five work items carry real copy (from the owner's activity descriptions); everything else is still
// PLACEHOLDER copy; replace it freely. Missing fields render nothing.
// Logo images (image.logo: true) are the organizations' own marks, shown in greyscale and coloured on hover.
// OWNER RULE: never show time commitments (hours/week, weeks/year) on any work item, including future ones.

const BODY = ['Placeholder. Copy to come.'];
const TEASER = 'Placeholder. One sentence to come.';

export const work = [
	{
		id: '001',
		slug: 'scribe-studio',
		org: 'Scribe Studio',
		role: 'Ex-Lead Developer [acquired]',
		dates: 'Grades 9, 10 (Year)',
		feature: true,
		teaser: 'Created an AI-powered software suite to streamline clinical documentation.',
		body: [
			'Clinics and hospitals could use the software to create discharge summaries, operative parts, surgical reports etc.',
			'ScribeMate was adopted in 6 midwest-based medical practices before all software and IP was acquired by an enterprise software investment firm for a 6-figure exit.',
		],
		facts: [
			{ k: 'Role', v: 'Ex-Lead Developer [acquired]' },
			{ k: 'Product', v: 'ScribeMate' },
			{ k: 'Team', v: '3-member entity' },
			{ k: 'Adoption', v: '6 midwest-based medical practices' },
			{ k: 'Outcome', v: 'Software and IP acquired (6-figure exit)' },
			{ k: 'Grades', v: '9, 10 (Year)' },
		],
		image: {
			src: 'images/work/scribe-studio/large.webp',
			alt: 'Demo scan of an abdominopelvic CT shown in a planning interface, with a 3D volume view and axial and coronal slice views',
		},
	},
	{
		id: '002',
		slug: 'duke-research',
		org: 'Duke',
		role: 'Computational Assistant',
		dates: 'Grade 11 (Break)',
		teaser: 'Lefkowitz Lab (2012 Nobel Prize in Chemistry), Duke University Medical Center.',
		body: [
			'Helping build a computational framework to compare beta-arrestin isoforms.',
			'Supporting the lab’s discovery of small-molecule beta-arrestin inhibitors.',
		],
		facts: [
			{ k: 'Role', v: 'Computational Assistant' },
			{ k: 'Lab', v: 'Lefkowitz Lab (2012 Nobel Prize in Chemistry)' },
			{ k: 'Institution', v: 'Duke University Medical Center' },
			{ k: 'Grade', v: '11 (Break)' },
		],
		image: { src: 'images/work/duke-research/logo.svg', alt: 'Duke University logo', logo: true },
	},
	{
		id: '003',
		slug: 'broad-institute',
		org: 'Broad Institute',
		role: 'Large-Data Assistant',
		dates: 'Grade 11 (School)',
		teaser: 'Eric and Wendy Schmidt Center, Broad Institute of MIT and Harvard.',
		body: [
			'Helped design a nanoparticle drug-delivery system tailored to the pH of the pancreas.',
			'Worked under postdoctoral researcher Tara Chari.',
		],
		facts: [
			{ k: 'Role', v: 'Large-Data Assistant' },
			{ k: 'Center', v: 'Eric and Wendy Schmidt Center' },
			{ k: 'Institution', v: 'Broad Institute of MIT and Harvard' },
			{ k: 'Grade', v: '11 (School)' },
			{ k: 'Under', v: 'Postdoctoral researcher Tara Chari' },
		],
		image: { src: 'images/work/broad-institute/logo.png', alt: 'Broad Institute logo', logo: true },
	},
	{
		id: '004',
		slug: 'huron-capital',
		org: 'Huron Capital',
		role: 'Summer Intern',
		dates: 'Grade 9 (Break)',
		teaser: 'Detroit private equity firm that invests $50 million or more per company.',
		body: [
			'Screened 40 pitch decks from companies with $1.5 billion combined revenue.',
			'Built 5 full LBO models with self-built C++ software → onboarded 2 others.',
		],
		facts: [
			{ k: 'Role', v: 'Summer Intern' },
			{ k: 'Intern to', v: 'Ex-Vice President Ryan Costello' },
			{ k: 'Grade', v: '9 (Break)' },
		],
		image: { src: 'images/work/huron-capital/logo.svg', alt: 'Huron Capital logo', logo: true },
	},
	{
		id: '005',
		slug: 'intel',
		org: 'Intel',
		role: 'Computational Artificial Intelligence Intern',
		dates: 'Grade 10 (Break)',
		teaser:
			'Engineered high-performance C++ solutions for the Persistent Memory team, building low-latency storage features from the ground up.',
		body: [
			'Worked with Intel’s Artificial Intelligence and Persistent Memory teams to develop a next-generation persistent storage solution that works like random-access memory, improving memory performance for data centers and personal computers.',
			'Collaborated with the Persistent Memory Development Kit and Programming Languages and Software Engineering teams to publish C++ code samples that help developers program persistent memory applications.',
			'Implemented data loss prevention across multiple Intel campuses using Veeam Backup and Replication, built a company-wide website consolidating millions of data points, and automated power usage monitoring with Selenium and Grafana.',
			'Shipped quality code that directly affected Intel engineers by co-developing the Persistent Memory Development Kit, providing critical architecture and programming foundations for enterprise integration.',
		],
		facts: [
			{ k: 'Role', v: 'Computational Artificial Intelligence Intern' },
			{ k: 'Company', v: 'Intel Corporation' },
			{ k: 'Teams', v: 'Artificial Intelligence, Persistent Memory' },
			{ k: 'Grade', v: '10 (Break)' },
		],
		image: { src: 'images/work/intel/logo.svg', alt: 'Intel logo', logo: true },
	},
];

// media.type: 'embed' (live site) | 'image' | 'link' (code snippet + link)
// embed.url null renders the hatch fallback + "Site link pending".
// embed.handshake: set true only if the embedded site posts {morena:'ready'} to its parent;
// otherwise the preview swaps in on iframe load.
const projectList = [
	{
		id: '006',
		slug: 'morena-institute',
		title: 'Morena Institute',
		tag: 'Live site',
		side: 'right',
		summary: 'Co-leading a research institution now merging with UC Irvine’s biomedical department as a satellite laboratory with 30 members.',
		body: [],
		facts: [
			{ k: 'Role', v: 'Co-lead' },
			{ k: 'Members', v: '30' },
			{ k: 'Type', v: 'Website' },
		],
		media: { type: 'embed', url: 'https://morena-labs.vercel.app/', handshake: false, w: 1440, h: 900 },
		link: { href: 'https://morena-labs.vercel.app/', label: 'Visit the live site' },
	},
	{
		id: '007',
		slug: 'morena-surgical',
		title: 'Morena Surgical',
		tag: 'Interactive site',
		side: 'left',
		summary: 'Morena Institute’s largest subsidiary in the development of a low cost ML-driven surgical device optimized for laparoscopic procedures.',
		body: [],
		facts: [
			{ k: 'Parent', v: 'Morena Institute' },
			{ k: 'Type', v: 'Interactive website' },
		],
		media: { type: 'embed', url: 'https://aisurfer64.github.io/3D-Morena-Surgical-Viewer/', handshake: false, w: 1440, h: 900 },
		link: { href: 'https://aisurfer64.github.io/3D-Morena-Surgical-Viewer/', label: 'Visit the live site' },
	},
	{
		id: '008',
		slug: 'research-poster',
		title: 'Research poster',
		tag: 'Poster',
		side: 'right',
		summary: 'Engineering Selectivity into Pancreatic Cancer Treatment: pH-Triggered, MUC1-Guided Codelivery of Chemotherapy and Immune Checkpoint Silencing',
		body: [],
		facts: [{ k: 'Type', v: 'Research poster' }],
		// src: display image; thumb: small preview; full: full-resolution render for zooming (3402x3888).
		media: {
			type: 'image',
			src: 'images/projects/research-poster/poster.webp',
			thumb: 'images/projects/research-poster/poster-thumb.webp',
			full: 'images/projects/research-poster/poster-full.webp',
			w: 3402,
			h: 3888,
			alt: 'Research poster: Lipid-based Codelivery of Doxorubicin and siRNA PD-L1, a multi-function chemo-immunotherapy selective to pancreatic cancer via its MUC1 overexpression',
		},
		link: { href: null, label: '' },
	},
	{
		id: '009',
		slug: 'neural-network-in-c',
		title: 'Neural network in C',
		tag: 'Code',
		side: 'left',
		summary: TEASER,
		body: BODY,
		facts: [{ k: 'Language', v: 'C' }],
		media: { type: 'link', snippet: '/* snippet to come */' },
		link: { href: null, label: 'View the code' },
	},
];

export const projects = projectList.map((p, i) => ({
	...p,
	n: `${String(i + 1).padStart(2, '0')} / ${String(projectList.length).padStart(2, '0')}`,
	isEmbed: p.media.type === 'embed',
	isImage: p.media.type === 'image',
	isLink: p.media.type === 'link',
	first: i === 0,
}));

// Margin labels in the About hero, each a "key / value" pair set in small mono type beside the headline
// (shown only above 1250px wide). They back up the headline using facts from the owner's own copy above:
// the names come straight from the work/project entries so they cannot drift; the role words are the owner's
// ("co-leading" in the Morena Institute text, "Ex-Lead Developer" on the Scribe Studio entry). Never invent.
const orgOf = slug => work.find(w => w.slug === slug).org;
const titleOf = slug => projects.find(p => p.slug === slug).title;

export const heroLabels = {
	// beside "AI Entrepreneur"
	entrepreneur: { key: 'Co-lead', value: titleOf('morena-institute') },
	// beside "Bridging"
	bridging: { key: 'Ex-Lead Developer', value: orgOf('scribe-studio') },
};

// ---------------------------------------------------------------------------------------------------
// Hobbies (010–012), between Awards and Contact. Each hobby is one "room" whose interaction matches its
// media: Viola (photos) = rolodex, Gym (clips) = 35mm strip through a gate, Tennis (both) = flip cards.
// All copy is the owner's, verbatim (curly apostrophes only). Never invent facts about the owner's hobbies;
// `pending: true` (room) or `storyPending: true` (card) renders a visible "(Copy to come)" marker.
// Media: an item without `src` renders a hatched placeholder; set `src` (and `poster` for clips,
// `srcset` for photos, `w`/`h` for both) for the real thing. Raw files go through media-inbox/ and
// scripts/hobby-media.py, which writes static/assets/hobbies/<slug>/ and prints the values to paste here.
// The number of items in `media` sets each room's scroll length; add or remove freely.

// How wide each room shows a photo, for the browser to pick from `srcset` (800w / 1600w from the converter).
const PHOTO_SIZES = {
	rolodex: '(max-width: 900px) 90vw, min(600px, 52vw)',
	cards: '(max-width: 900px) 46vw, clamp(150px, 18vw, 300px)',
	film: '(max-width: 900px) 86vw, 50vw', // fallback; real film photos get a per-frame size below
};

export const hobbiesIntro = {
	// Owner's line, verbatim (2026-11-28).
	text: 'Life away from the work: viola, the gym, and tennis.',
	pending: false,
	cue: 'Keep scrolling',
};

const hobbyList = [
	{
		id: '010',
		slug: 'viola',
		name: 'Viola',
		kind: 'Photos',
		mode: 'rolodex',
		// Owner's copy, verbatim (2026-11-28).
		copy: 'I’ve played viola since middle school. I made the advanced orchestra and got to compete against schools from across the state at Cedar Point. I spent a summer at Blue Lake Fine Arts Camp, joined the Oakland Youth Orchestras on my own outside of school, and I still play in my school’s symphony orchestra.',
		pending: false,
		// Order follows the copy: viola on stage, Cedar Point, Blue Lake (two), orchestra. Each photo is
		// mounted whole on its card (no cropping), so the cards stay uniform whatever the photo's shape.
		media: [
			{
				type: 'photo',
				src: 'assets/hobbies/viola/viola-02-1600.webp',
				srcset: 'assets/hobbies/viola/viola-02-800.webp 800w, assets/hobbies/viola/viola-02-1600.webp 1600w',
				w: 1600,
				h: 1200,
				alt: 'Holding a viola on an empty stage among music stands.',
			},
			{
				type: 'photo',
				src: 'assets/hobbies/viola/viola-03-1600.webp',
				srcset: 'assets/hobbies/viola/viola-03-800.webp 800w, assets/hobbies/viola/viola-03-1600.webp 1600w',
				w: 1600,
				h: 1157,
				alt: 'The orchestra in matching pink shirts with its trophies in front of the Cedar Point sign.',
			},
			{
				type: 'photo',
				src: 'assets/hobbies/viola/viola-01-1600.webp',
				srcset: 'assets/hobbies/viola/viola-01-800.webp 800w, assets/hobbies/viola/viola-01-1600.webp 1600w',
				w: 1600,
				h: 1200,
				alt: 'Standing in front of the outdoor amphitheater at Blue Lake Fine Arts Camp.',
			},
			{
				type: 'photo',
				src: 'assets/hobbies/viola/viola-04-1600.webp',
				srcset: 'assets/hobbies/viola/viola-04-800.webp 800w, assets/hobbies/viola/viola-04-1600.webp 1600w',
				w: 1600,
				h: 1608,
				alt: 'Instrument cases resting on the ground among the pines at camp.',
			},
			{
				type: 'photo',
				src: 'assets/hobbies/viola/viola-05-1600.webp',
				srcset: 'assets/hobbies/viola/viola-05-800.webp 800w, assets/hobbies/viola/viola-05-1600.webp 1569w',
				w: 1569,
				h: 1587,
				alt: 'String players performing in an orchestra.',
			},
		],
	},
	{
		id: '011',
		slug: 'gym',
		name: 'Gym',
		kind: 'Clips + photos',
		mode: 'film',
		// Owner's copy, verbatim (2026-11-28; "5–6 days" per the owner's edit).
		copy: 'I started lifting about 3.5 months ago. I go 5–6 days a week, track my calories, and post my progress on TikTok to stay accountable. Still early, but it’s the best habit I’ve built.',
		pending: false,
		// Order (owner's call): sauna clip, the gym, the calorie log, mirror clip, the TikTok account.
		// Frames take each item's own proportions (w/h), so nothing is cropped.
		media: [
			{
				type: 'clip',
				src: 'assets/hobbies/gym/gym-01.mp4',
				poster: 'assets/hobbies/gym/gym-01-poster.webp',
				w: 608,
				h: 1080,
				alt: 'Short progress clip in a wooden sauna, shirt lifted.',
			},
			{
				type: 'photo',
				src: 'assets/hobbies/gym/gym-02-1600.webp',
				srcset: 'assets/hobbies/gym/gym-02-800.webp 800w, assets/hobbies/gym/gym-02-1600.webp 1242w',
				w: 1242,
				h: 2208,
				alt: 'An empty gym floor with weight machines in late-afternoon sun.',
			},
			{
				type: 'photo',
				src: 'assets/hobbies/gym/gym-04-1600.webp',
				srcset: 'assets/hobbies/gym/gym-04-800.webp 800w, assets/hobbies/gym/gym-04-1600.webp 1080w',
				w: 1080,
				h: 560,
				alt: 'A day’s nutrition log: calories, protein, carbs, fat and water against their targets.',
			},
			{
				type: 'clip',
				src: 'assets/hobbies/gym/gym-05.mp4',
				poster: 'assets/hobbies/gym/gym-05-poster.webp',
				w: 608,
				h: 1080,
				alt: 'Mirror progress clip in a gym changing room.',
			},
			{
				type: 'photo',
				src: 'assets/hobbies/gym/gym-03-1600.webp',
				srcset: 'assets/hobbies/gym/gym-03-800.webp 800w, assets/hobbies/gym/gym-03-1600.webp 1206w',
				w: 1206,
				h: 2474,
				alt: 'Screenshot of the TikTok profile where the progress posts go.',
			},
		],
	},
	{
		id: '012',
		slug: 'tennis',
		name: 'Tennis',
		kind: 'Clips + photos',
		mode: 'cards',
		// Owner's copy, verbatim (2026-11-28).
		copy: 'I’ve been playing tennis since sixth grade. I competed through middle school, and since my high school doesn’t have a team, I’ve kept it up with friends and family. It’s the one sport I know I’ll still be playing when I’m old. It slows everything down.',
		pending: false,
		// Order and stories (the back of each card) are the owner's. Every item is landscape, so each is
		// mounted whole on its card (no cropping). 02 arrived as a 2 s video; the owner calls it a photo, so
		// it is one frame of it (hobby-media.py --still). 03 is the serve from 24.5 s (--start); 04 is the second
		// half of its 20 s video (owner's call: --start 10.17 --max-seconds 10.2); clips are 720p.
		media: [
			{
				type: 'photo',
				src: 'assets/hobbies/tennis/tennis-01-1600.webp',
				srcset: 'assets/hobbies/tennis/tennis-01-800.webp 800w, assets/hobbies/tennis/tennis-01-1600.webp 1600w',
				w: 1600,
				h: 1200,
				alt: 'Two young players with their awards beside the State Champions banners at the courts.',
				story: 'Winning my first tournament.',
			},
			{
				type: 'photo',
				src: 'assets/hobbies/tennis/tennis-02-1600.webp',
				srcset: 'assets/hobbies/tennis/tennis-02-800.webp 800w, assets/hobbies/tennis/tennis-02-1600.webp 1600w',
				w: 1600,
				h: 900,
				alt: 'Two players hitting on a far court inside a tennis dome.',
				story: 'Hitting with my younger brother before his first tournament.',
			},
			{
				type: 'clip',
				src: 'assets/hobbies/tennis/tennis-03.mp4',
				poster: 'assets/hobbies/tennis/tennis-03-poster.webp',
				w: 720,
				h: 406,
				alt: 'Slow-motion practice serves from a basket of balls on an outdoor court.',
				story: 'Slow-mo from when I was first learning to serve.',
			},
			{
				type: 'clip',
				src: 'assets/hobbies/tennis/tennis-04.mp4',
				poster: 'assets/hobbies/tennis/tennis-04-poster.webp',
				w: 720,
				h: 406,
				alt: 'A match on an indoor court, filmed from the viewing balcony.',
				story: 'My first match on an indoor court.',
			},
			{
				type: 'clip',
				src: 'assets/hobbies/tennis/tennis-05.mp4',
				poster: 'assets/hobbies/tennis/tennis-05-poster.webp',
				w: 720,
				h: 406,
				alt: 'Hitting on an outdoor court under a blue sky, seen through the fence.',
				story: 'Just hitting outdoors.',
			},
		],
	},
];

const pad2 = n => String(n).padStart(2, '0');

// Derived fields the templates need (Handlebars has no helpers here): zero-padded numbers, refs, flags.
export const hobbies = hobbyList.map(h => ({
	...h,
	letters: [...h.name],
	count: pad2(h.media.length),
	isRolodex: h.mode === 'rolodex',
	isFilm: h.mode === 'film',
	isCards: h.mode === 'cards',
	hasClips: h.media.some(m => m.type === 'clip'),
	media: h.media.map((m, i) => ({
		...m,
		n: pad2(i + 1),
		ref: `(${h.id})-${pad2(i + 1)}`,
		edge: `${h.id} ▸ ${pad2(i + 1)}A`,
		tab: i % 3,
		isClip: m.type === 'clip',
		isPhoto: m.type === 'photo',
		ar: m.w && m.h ? +(m.w / m.h).toFixed(4) : 1.5, // media proportions (film frames, mounted cards; placeholder 3:2)
		// Film frames are at most 420px tall, so a frame is never wider than 420 x its proportions.
		sizes: h.mode === 'film' && m.w && m.h ? `min(${Math.round((420 * m.w) / m.h)}px, 86vw)` : PHOTO_SIZES[h.mode],
	})),
}));

export const hobbiesRange = `(${hobbies[0].id} — ${hobbies[hobbies.length - 1].id})`;

// Stills for the contact sheet behind the Hobbies intro (components/HobbiesSheet.js): viola, gym and tennis in
// turn, so no two neighbours share a hobby. Phones show the first 6. The screenshots (calorie log, TikTok)
// are left out; clips appear by their posters. `pos` is the crop centre for the square frames.
const SHEET = 'assets/hobbies/';
export const hobbiesSheet = [
	{ slug: 'viola', src: `${SHEET}viola/viola-02-800.webp` },
	{ slug: 'gym', src: `${SHEET}gym/gym-01-poster.webp`, pos: '45% 55%' },
	{ slug: 'tennis', src: `${SHEET}tennis/tennis-01-800.webp` },
	{ slug: 'viola', src: `${SHEET}viola/viola-03-800.webp` },
	{ slug: 'gym', src: `${SHEET}gym/gym-02-800.webp`, pos: '50% 45%' },
	{ slug: 'tennis', src: `${SHEET}tennis/tennis-02-800.webp` },
	{ slug: 'viola', src: `${SHEET}viola/viola-01-800.webp` },
	{ slug: 'gym', src: `${SHEET}gym/gym-05-poster.webp`, pos: '50% 55%' },
	{ slug: 'tennis', src: `${SHEET}tennis/tennis-03-poster.webp` },
];
