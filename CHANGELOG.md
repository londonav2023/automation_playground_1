# Changelog

## v1.1.0 — 2026-12-02

- The site can be hosted as static files on GitHub Pages. There the API runs inside the page (same code, same results and messages); with `npm start` it is still a real HTTP API.
- All links and file paths are relative, so the site works in a sub-folder such as `/automation_playground_1/`.
- GitHub Actions workflow that runs the tests and deploys `public/` to GitHub Pages.
- Docs page says where the API runs on the current copy of the site (`data-testid="api-mode"`).
- No changes to locators, dataset, formula or messages.

## v1.0.0 — 2026-12-02

- First release: search, results list, technique dropdown, calculator modal, validation, public API, Docs and Settings pages.
- Challenge modes: Delay, Dynamic IDs, Shuffled results, Native select, Iframe, Shadow DOM, Flaky API, Cookie banner. `?seed=` parameter for repeatable runs.
- Dataset v1 with 10 swimming techniques (MET values from the Compendium of Physical Activities).
