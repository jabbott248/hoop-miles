# hoop-miles

How far do basketball teams fly in a season, and how would it change if the divisions were redrawn?

hoop-miles turns a league schedule into flights. Each team's trip from one game city to the next is worked out with SQL (window functions, joins, and aggregates). The site then shows each team's miles, trips, and back-to-backs, and lets you swap teams between divisions to see how a mock season's travel changes.

**Live site:** https://jabbott248.github.io/hoop-miles/

## How it works

- **React + TypeScript** frontend, built with Vite.
- **DuckDB-WASM** runs a full SQL database inside the browser, so every number on the page comes from a real SQL query with no backend server.
- **GitHub Actions** builds the site and deploys it to GitHub Pages on every push to `main`.

## Run it locally

```bash
npm install
npm run dev
```

## Status

Early setup: the app starts DuckDB in the browser. Schedule data, the travel queries, and the map are next.
