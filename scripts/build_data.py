#!/usr/bin/env python3
"""Build the CSV tables the site queries with DuckDB.

Downloads every 2025-26 regular-season game from ESPN's public scoreboard API
and airport coordinates from OurAirports (public domain), then writes four
tables to public/data/:

  teams.csv     30 teams with conference, division, home arena and airport,
                colors, and logo URLs (logos are hotlinked from ESPN, not stored)
  venues.csv    every arena a game was played in, and the airport serving it
  airports.csv  coordinates for each airport used
  games.csv     every completed game: date, teams, score, venue

Downloads are cached in .cache/ so re-running is fast and polite.

Usage: python3 scripts/build_data.py
"""

from __future__ import annotations

import csv
import datetime as dt
import gzip
import json
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
OUT = ROOT / "public" / "data"

SEASON_START = dt.date(2025, 10, 21)
SEASON_END = dt.date(2026, 4, 12)
ESPN_URL = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates={}&limit=50"
AIRPORTS_URL = "https://davidmegginson.github.io/ourairports-data/airports.csv"

# ESPN abbreviation -> standard NBA abbreviation
TEAM_CODES = {"GS": "GSW", "NO": "NOP", "NY": "NYK", "SA": "SAS", "UTAH": "UTA", "WSH": "WAS"}

# Conference and division for each team (unchanged since 2004-05).
DIVISIONS = {
    "East": {
        "Atlantic": ["BOS", "BKN", "NYK", "PHI", "TOR"],
        "Central": ["CHI", "CLE", "DET", "IND", "MIL"],
        "Southeast": ["ATL", "CHA", "MIA", "ORL", "WAS"],
    },
    "West": {
        "Northwest": ["DEN", "MIN", "OKC", "POR", "UTA"],
        "Pacific": ["GSW", "LAC", "LAL", "PHX", "SAC"],
        "Southwest": ["DAL", "HOU", "MEM", "NOP", "SAS"],
    },
}

# The airport assumed to serve each game city. Teams fly charters, often from
# smaller airports, so these are approximations; cities that share an airport
# (Brooklyn/New York, Los Angeles/Inglewood) are treated as a bus ride.
CITY_AIRPORTS = {
    "Atlanta": "ATL", "Austin": "AUS", "Berlin": "BER", "Boston": "BOS",
    "Brooklyn": "LGA", "Charlotte": "CLT", "Chicago": "ORD", "Cleveland": "CLE",
    "Dallas": "DFW", "Denver": "DEN", "Detroit": "DTW", "Houston": "IAH",
    "Indianapolis": "IND", "Inglewood": "LAX", "Las Vegas": "LAS", "London": "LHR",
    "Los Angeles": "LAX", "Memphis": "MEM", "Mexico City": "MEX", "Miami": "MIA",
    "Milwaukee": "MKE", "Minneapolis": "MSP", "New Orleans": "MSY", "New York": "LGA",
    "Oklahoma City": "OKC", "Orlando": "MCO", "Philadelphia": "PHL", "Phoenix": "PHX",
    "Portland": "PDX", "Sacramento": "SMF", "Salt Lake City": "SLC",
    "San Antonio": "SAT", "San Francisco": "SFO", "Toronto": "YYZ", "Washington": "DCA",
}


def fetch(url: str, path: Path) -> bytes:
    """Download url to path unless it is already cached."""
    if path.exists():
        return path.read_bytes()
    path.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "hoop-miles data build", "Accept-Encoding": "gzip"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                body = resp.read()
                if resp.headers.get("Content-Encoding") == "gzip":
                    body = gzip.decompress(body)
            path.write_bytes(body)
            time.sleep(0.25)
            return body
        except OSError as err:
            if attempt == 2:
                raise
            print(f"retrying {url}: {err}")
            time.sleep(2)
    raise AssertionError("unreachable")


def team_code(espn_abbr: str) -> str:
    return TEAM_CODES.get(espn_abbr, espn_abbr)


def load_games() -> tuple[list[dict], dict[str, dict], dict[str, tuple[str, str]]]:
    """Return completed games, team details, and venue cities from ESPN."""
    nba_teams = {t for conf in DIVISIONS.values() for div in conf.values() for t in div}
    games, team_info, venues = [], {}, {}
    day = SEASON_START
    while day <= SEASON_END:
        stamp = day.strftime("%Y%m%d")
        data = json.loads(fetch(ESPN_URL.format(stamp), CACHE / "espn" / f"{stamp}.json"))
        for event in data["events"]:
            comp = event["competitions"][0]
            # Postponed games reappear later on their make-up date.
            if comp["status"]["type"]["name"] != "STATUS_FINAL":
                continue
            side = {c["homeAway"]: c for c in comp["competitors"]}
            home, away = team_code(side["home"]["team"]["abbreviation"]), team_code(side["away"]["team"]["abbreviation"])
            if home not in nba_teams or away not in nba_teams:  # All-Star games
                continue
            for c in comp["competitors"]:
                t = c["team"]
                team_info[team_code(t["abbreviation"])] = {
                    "name": t["displayName"],
                    "short_name": t["shortDisplayName"],
                    "color": "#" + t["color"],
                    "logo": t["logo"],
                    "logo_dark": t["logoDark"],
                }
            venue = comp["venue"]["fullName"]
            venues[venue] = (comp["venue"]["address"]["city"], comp["venue"]["address"].get("state") or "")
            games.append({
                "game_id": event["id"],
                "game_date": day.isoformat(),  # US Eastern calendar date
                "away_team": away,
                "home_team": home,
                "away_score": side["away"]["score"],
                "home_score": side["home"]["score"],
                "venue": venue,
                "note": "; ".join(n.get("headline", "") for n in comp.get("notes", [])),
            })
        day += dt.timedelta(days=1)
    return games, team_info, venues


def load_airports(codes: set[str]) -> list[dict]:
    raw = fetch(AIRPORTS_URL, CACHE / "airports.csv").decode("utf-8")
    found = {}
    for row in csv.DictReader(raw.splitlines()):
        if row["iata_code"] in codes and row["type"] in {"large_airport", "medium_airport"}:
            found[row["iata_code"]] = {
                "airport": row["iata_code"],
                "name": row["name"],
                "city": row["municipality"],
                "country": row["iso_country"],
                "lat": round(float(row["latitude_deg"]), 5),
                "lon": round(float(row["longitude_deg"]), 5),
            }
    missing = codes - found.keys()
    if missing:
        raise SystemExit(f"No coordinates found for airports: {sorted(missing)}")
    return sorted(found.values(), key=lambda a: a["airport"])


def write_csv(name: str, rows: list[dict]) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / name, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f"wrote {len(rows):>5} rows to public/data/{name}")


def main() -> None:
    games, team_info, venues = load_games()

    unmapped = {city for city, _ in venues.values()} - CITY_AIRPORTS.keys()
    if unmapped:
        raise SystemExit(f"Add an airport for these cities: {sorted(unmapped)}")

    # Home arena = the arena each team hosted the most games in. Games a team
    # hosted anywhere else (Mexico City, Berlin, Austin...) count as neutral sites.
    home_counts: dict[str, dict[str, int]] = {}
    for g in games:
        home_counts.setdefault(g["home_team"], {}).setdefault(g["venue"], 0)
        home_counts[g["home_team"]][g["venue"]] += 1
    home_venue = {team: max(counts, key=counts.get) for team, counts in home_counts.items()}

    teams = [
        {
            "team": team,
            "name": team_info[team]["name"],
            "short_name": team_info[team]["short_name"],
            "conference": conf,
            "division": div,
            "home_venue": home_venue[team],
            "home_airport": CITY_AIRPORTS[venues[home_venue[team]][0]],
            "color": team_info[team]["color"],
            "logo": team_info[team]["logo"],
            "logo_dark": team_info[team]["logo_dark"],
        }
        for conf, divs in DIVISIONS.items()
        for div, members in divs.items()
        for team in members
    ]
    venue_rows = [
        {"venue": v, "city": city, "region": region, "airport": CITY_AIRPORTS[city]}
        for v, (city, region) in sorted(venues.items(), key=lambda kv: kv[1])
    ]
    airports = load_airports({v["airport"] for v in venue_rows})

    write_csv("teams.csv", teams)
    write_csv("venues.csv", venue_rows)
    write_csv("airports.csv", airports)
    write_csv("games.csv", sorted(games, key=lambda g: (g["game_date"], g["game_id"])))


if __name__ == "__main__":
    main()
