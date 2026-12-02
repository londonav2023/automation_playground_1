/*
 * Automation Playground – runtime config.
 *
 * This file is used as-is when the site is hosted as static files (GitHub Pages):
 * there is no server there, so the API runs inside the page (js/api.js).
 * When you run `npm start`, server.js serves its own version of this file with
 * { api: 'server' }, and the page calls the real HTTP API at /api/...
 */
window.PLAYGROUND_CONFIG = { api: 'browser' };
