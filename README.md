# hoop-miles

How far do basketball teams fly in a season, and how would it change if the divisions were redrawn?

hoop-miles turns a league schedule into flights. Each team's trip from one game city to the next is worked out with SQL (window functions, joins, and aggregates). The site shows each team's miles, flights, and back-to-backs for the 2025-26 NBA regular season, with every flight listed. Next up: swapping teams between divisions to see how a mock season's travel changes.

**Live site:** https://jabbott248.github.io/hoop-miles/

## How it works

- **React + TypeScript** frontend, built with Vite.
- **DuckDB-WASM** runs a full SQL database inside the browser. The site loads four CSV tables into it, and every number on the page comes from a SQL query, with no backend server.
- **GitHub Actions** builds the site and deploys it to GitHub Pages on every push to `main`.

## The SQL

All queries live in [`src/sql/`](src/sql), and the site can show each one under the table it produces.

| File | What it does |
| --- | --- |
| [`schema.sql`](src/sql/schema.sql) | Loads the tables, builds a `team_games` view (each game from both teams' side) and a `flights` view: `LAG()` over each team's games pairs every game city with the previous one, and a haversine formula gives the miles between airports. |
| [`team_summary.sql`](src/sql/team_summary.sql) | Ranks teams by miles, with flight counts, longest flight, and back-to-backs (with and without a flight between the games). |
| [`team_flights.sql`](src/sql/team_flights.sql) | Lists one team's flights in order with a running season total. |

## The data

[`scripts/build_data.py`](scripts/build_data.py) builds the tables in [`public/data/`](public/data):

- **games.csv**: all 1,230 regular-season games plus the NBA Cup final, from ESPN's public scoreboard API. Postponed games are counted once, on their make-up date; All-Star games are excluded.
- **teams.csv**: 30 teams with conference, division, and home airport.
- **venues.csv**: every arena used, including neutral sites (Mexico City, Las Vegas, Berlin, London, and the Spurs' games in Austin).
- **airports.csv**: airport coordinates from [OurAirports](https://ourairports.com/data/) (public domain).

To rebuild the data (Python 3, no packages needed):

```bash
python3 scripts/build_data.py
```

### Modeling assumptions

- Each team starts and ends the season at home and flies straight from one game city to the next. Real teams sometimes fly home during long breaks, which this doesn't capture.
- Distances are straight-line (great-circle) miles between the main commercial airport for each city. Teams fly charters, often from smaller airports, so these are approximations.
- Cities that share an airport (New York and Brooklyn, the two Los Angeles arenas) count as a bus ride, not a flight.

## Run it locally

```bash
npm install
npm run dev
```
