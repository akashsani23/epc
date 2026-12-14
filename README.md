# Sitegrid – EPC project delivery platform

Front end for the EPC Project Delivery Platform, built from `Eps/EPC Project Delivery Platform – Spec v0.3.pdf`
and the wireframes in `Eps/EPC Platform Front-end Reference v0.3.html`.

React 19 (JSX) · Vite · Tailwind CSS v4 · React Router · Immer · lucide icons · IBM Plex type.

```
npm install
npm run dev      # http://localhost:5173
npm run build
```

Data is kept in the browser (localStorage) and seeded with a sample 10 MW, two-site project.
"Reset sample data" at the bottom of the sidebar restores it. Use the role switcher in the
top bar to see what each role can see and do.

## Layout

| Path | What it holds |
| --- | --- |
| `src/config` | Roles and permissions, status and stage ladders, units, scopes |
| `src/data/library.js` | Default solar ground-mount library (128 execution activities in 10 phases, procurement, documents) |
| `src/lib` | Pure logic: dates, scheduling and dependencies, progress roll-up, validation |
| `src/store` | State, actions (reducer), sample data, selectors |
| `src/components` | UI kit and app shell |
| `src/pages` | Screens; `pages/site` is the site setup screen |

## Build status

Milestone 1 (done): project and site master with capacity rule, site setup grid for Documentation,
Procurement and Execution, statutory approvals tab, weights, baseline with validation, change requests
and revisions with version diff, team and roles with per-site overrides, audit log, library browser.

Next: Plan view (Gantt and dependencies), procurement tracker, document register, site logs
(daily progress, material and stock, issues, NCR, safety, manpower), dashboards, client link,
mobile daily log.
