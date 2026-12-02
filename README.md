# Automation Playground #1 – Calories Burned Calculator

A small, public practice website for people learning **test automation**. It has one realistic flow:

**search a swimming technique → pick a result → fill in a form → get the calories burned**

It is built to be tested: stable `data-testid` locators, a fixed dataset and formula (every expected result is known), a public API, and optional **challenge modes** that make tests harder on purpose.

## Run it

You need [Node.js](https://nodejs.org/) 18 or newer. There are no dependencies to install.

```bash
npm start
```

Open <http://localhost:3000>. To use another port: `PORT=8080 npm start`.

## GitHub Pages

The site also runs as static files on GitHub Pages, with no server:
**https://londonav2023.github.io/automation_playground_1/**

- Every push to `main` runs the tests and deploys the `public/` folder ([.github/workflows/pages.yml](.github/workflows/pages.yml)).
- One-time setup: in the repository go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
- On GitHub Pages the API runs **inside the page** (the same code as the server, `public/js/api.js`), so the UI, results and messages are identical. There is no HTTP API to call there: for API testing with Postman, REST Assured or curl, run the site locally with `npm start`.
- How it knows: `public/js/config.js` says `api: 'browser'`; `server.js` serves its own version of that file with `api: 'server'`.

## Your first test

1. Type `freestyle` in the search box.
2. Click **Swimming laps, freestyle, light/moderate effort**.
3. Enter weight `150`, unit **Pounds**, duration `30`.
4. Click **Calculate** and check the result: **Calories burned: 197 kcal**.

Selenium / Playwright / Cypress locators for every element, the formula, the dataset, the validation rules and the API are on the **Docs** page.

## Pages

| Page | URL | What it is |
| --- | --- | --- |
| Home | `/` | Search, results list, technique dropdown and the calculator modal |
| Docs | `/docs.html` (or `/docs` on the Node server) | Formula, dataset, validation rules, API, locator list, exercises, changelog |
| Settings | `/settings.html` (or `/settings` on the Node server) | Turn challenge modes on or off, set a random seed, reset settings |

Useful URL parameters: `?q=back` (search), `?technique=SW-02` (open the calculator), `?mode=delay` (challenge mode), `?seed=42` (repeatable randomness).

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/techniques?q=back` | Search techniques; returns id, name, met |
| GET | `/api/techniques/{id}` | One technique; 404 if not found |
| POST | `/api/calculate` | Body: `techniqueId`, `weight`, `unit` (`lb`/`kg`/`st`), `minutes`. Returns `kcal`, `weightKg`, `hours`, `met` |
| GET | `/api/version` | App version and build date |

```bash
curl -s -X POST http://localhost:3000/api/calculate \
  -H "Content-Type: application/json" \
  -d '{"techniqueId":"SW-02","weight":150,"unit":"lb","minutes":30}'
```

Invalid input returns `400` with a list of field errors, using the same messages as the UI. Full details on the Docs page.

## Challenge modes

All off by default. Turn them on in **Settings** or for one run with the URL, e.g. `/?mode=delay` or `/?mode=shuffle,dynamic-ids&seed=42`.

| Mode | URL key | What changes | Skill practised |
| --- | --- | --- | --- |
| Delay | `delay` | Results and the result value appear after a random 1–5 s wait | Explicit waits, no fixed sleeps |
| Dynamic IDs | `dynamic-ids` | `id` attributes change on every load (`data-testid` stays) | Choosing robust locators |
| Shuffled results | `shuffle` | Result order changes on every search | Finding items by text, not position |
| Native select | `native-select` | The unit dropdown is a native `<select>` instead of a custom list | Both kinds of dropdown |
| Iframe | `iframe` | The calculator loads inside an iframe | Switching frames |
| Shadow DOM | `shadow-dom` | The calculator is a web component with a shadow root | Shadow DOM locators |
| Flaky API | `flaky-api` | 1 in 5 calls to `/api/calculate` fails | Retry logic and error-state checks |
| Cookie banner | `cookie-banner` | A consent banner covers the page on first load | Handling overlays |

## Project structure

```
server.js                 Web server + API (Node.js, no dependencies)
public/
  index.html              Home page (search, results, calculator modal)
  docs.html               Docs page
  settings.html           Settings page
  calculator.html         Calculator page used inside the iframe (Iframe mode)
  css/styles.css
  js/config.js            api: 'browser' for static hosting (the Node server replaces it with 'server')
  js/core.js              Dataset, formula, validation and messages – shared by the UI and the API
  js/api.js               API routes and responses – used by server.js and, on GitHub Pages, by the page
  js/common.js            Settings, challenge modes, seeded random, API client, cookie banner
  js/calculator.js        The calculator component (light DOM, Shadow DOM or iframe)
  js/app.js               Home page logic
  js/settings.js, docs.js, calculator-frame.js
test/                     The app's own unit and API tests (node:test)
.github/workflows/        GitHub Pages deployment
```

## Developer notes

- `npm test` runs the app's own unit and API tests (no dependencies).
- The dataset, formula, locators and messages must not change within a major version. List every change in [CHANGELOG.md](CHANGELOG.md) and on the Docs page.
- Decisions made where the spec left a choice (see "Open questions" in the spec):
  - The calculator is a **modal**, and the result appears **on Calculate click** (not live).
  - A value with too many decimal places (e.g. `150.25` lb, `30.5` minutes) shows the field's range message.
  - In Stone/Pounds, both Stone and Pounds are required (enter `0` pounds for a whole stone).
  - Changing the unit converts and rounds to 1 decimal; the calculation uses the value shown in the field.
  - The technique dropdown goes back to "Select a technique" when the calculator closes.
  - A–Z sorting is case-insensitive by character code, so “Swimming laps…” comes before “Swimming, …”.
