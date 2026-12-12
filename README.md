# hoop-miles

How far do basketball teams fly in a season, and how would it change if the divisions were redrawn?

hoop-miles turns a league schedule into flights. Each team's trip from one game city to the next is worked out with SQL (window functions, joins, and aggregates). The site shows each team's miles, flights, and back-to-backs for the 2025-26 NBA regular season, with every flight listed and drawn on a map, and lets you swap teams between divisions to see how a mock season's travel changes.

**Live site:** https://jabbott248.github.io/hoop-miles/

## How it works

- **React + TypeScript** frontend, built with Vite.
- **DuckDB-WASM** runs a full SQL database inside the browser. The site loads four CSV tables into it, and every number on the page comes from a SQL query, with no backend server.
- **d3-geo** draws the flight map as plain SVG: a Lambert conformal conic projection of North America, with outlines from [us-atlas](https://github.com/topojson/us-atlas) and [world-atlas](https://github.com/topojson/world-atlas) (Natural Earth, public domain). Map outlines load only once the map is shown.
- **GitHub Actions** builds the site and deploys it to GitHub Pages on every push to `main`.

## The SQL

All queries live in [`src/sql/`](src/sql), and the site can show each one under the table it produces.

| File | What it does |
| --- | --- |
| [`schema.sql`](src/sql/schema.sql) | Loads the tables, builds a `team_games` view (each game from both teams' side) and a `flights` view: `LAG()` over each team's games pairs every game city with the previous one, and a haversine formula gives the miles between airports. |
| [`team_summary.sql`](src/sql/team_summary.sql) | Ranks teams by miles, with flight counts, longest flight, and back-to-backs (with and without a flight between the games). |
| [`team_flights.sql`](src/sql/team_flights.sql) | Lists one team's flights in order with a running season total. |
| [`map_routes.sql`](src/sql/map_routes.sql) | Groups flights into routes (A→B and B→A together) for the league or one team, so the map draws one line per route, weighted by how often it was flown. |
| [`map_airports.sql`](src/sql/map_airports.sql) | Airports on the map, sized by team arrivals, with which teams call each one home. |
| [`swap.sql`](src/sql/swap.sql) | Trades two teams' places in the league with an `UPDATE ... FROM`. Every view above recalculates from the new assignment. |
| [`reset.sql`](src/sql/reset.sql) | Puts every team back in its real place. |

### How a division swap works

The schedule is stored by *slot*: each team's place in the league. An `assignment` table says which team fills each slot, and every team starts in its own. Swapping two teams trades their slots, so each one takes over the other's division and real schedule (same dates, opponents, and home/away games), played from its own home arena. The `schedule` view rewrites every game through `assignment`, so the flights, leaderboard, and comparison against the real season (`actual_travel`) all update with no data reloaded. Swaps stack, and swapping a pair back undoes it.

## The data

[`scripts/build_data.py`](scripts/build_data.py) builds the tables in [`public/data/`](public/data):

- **games.csv**: all 1,230 regular-season games plus the NBA Cup final, from ESPN's public scoreboard API. Postponed games are counted once, on their make-up date; All-Star games are excluded.
- **teams.csv**: 30 teams with conference, division, home arena and airport, colors, and logo URLs. Logos load from ESPN's CDN and are not stored in this repo.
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

## Disclaimer

Team names and logos are trademarks of the NBA and its teams. hoop-miles is an independent fan project and is not affiliated with or endorsed by the NBA.
