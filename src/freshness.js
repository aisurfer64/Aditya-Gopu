// GitHub Pages lets browsers keep index.html for 10 minutes (Cache-Control: max-age=600), so right after a
// deploy a returning visitor can be shown the previous version. This asks for the deployed build id
// (version.json, fetched with the cache off) and, when it is newer than the running page, loads the page
// once at a fresh address (?v=<build>) that no cache has seen. Built site only (see vite.config.js).
const KEY = 'fresh-build';

export default function ensureFreshBuild() {
	// Arrived through the fresh address: tidy it back to the plain URL (the hash, e.g. a project, is kept).
	const here = new URL(location.href);
	if (here.searchParams.has('v')) {
		here.searchParams.delete('v');
		history.replaceState(history.state, '', here);
	}
	// Taken now, before App starts: App reads the hash (a project deep link) and then clears it from the URL.
	const landing = here.href;

	fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' })
		.then(r => (r.ok ? r.json() : null))
		.then(v => {
			if (!v || !v.build || v.build === __BUILD__) return;
			// One try per build per tab, so a slow CDN can never cause a reload loop.
			try {
				if (sessionStorage.getItem(KEY) === v.build) return;
				sessionStorage.setItem(KEY, v.build);
			} catch {
				return;
			}
			const next = new URL(landing);
			next.searchParams.set('v', v.build);
			location.replace(next);
		})
		.catch(() => {});
}
