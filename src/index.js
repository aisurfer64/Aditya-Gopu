import App from "./App/App";
import ensureFreshBuild from "./freshness";

// Built site: if the browser served a cached copy of an older deploy, load the newest one.
if (import.meta.env.PROD) ensureFreshBuild();

new App();
