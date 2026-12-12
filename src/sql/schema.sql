-- Load the four source tables from the CSV files in public/data.
CREATE TABLE teams    AS SELECT * FROM read_csv('teams.csv', header = true);
CREATE TABLE venues   AS SELECT * FROM read_csv('venues.csv', header = true);
CREATE TABLE airports AS SELECT * FROM read_csv('airports.csv', header = true);
CREATE TABLE games    AS SELECT * FROM read_csv('games.csv', header = true, types = {'game_date': 'DATE', 'note': 'VARCHAR'});

-- Every game from each team's point of view, with the airport serving the arena.
CREATE VIEW team_games AS
SELECT
    t.team,
    g.game_id,
    g.game_date,
    g.home_team = t.team                                        AS is_home,
    CASE WHEN g.home_team = t.team THEN g.away_team ELSE g.home_team END AS opponent,
    g.venue,
    v.city,
    v.airport
FROM games g
JOIN teams t  ON t.team IN (g.home_team, g.away_team)
JOIN venues v ON v.venue = g.venue;

-- One row per flight: a team moving from one game city to the next.
-- Teams start and end the season at home, and fly straight from game to game.
CREATE VIEW flights AS
WITH stops AS (
    SELECT team, 0 AS seq, NULL::DATE AS stop_date, home_airport AS airport, NULL AS game_id
    FROM teams
    UNION ALL
    SELECT team, 1, game_date, airport, game_id
    FROM team_games
    UNION ALL
    SELECT team, 2, NULL::DATE, home_airport, NULL
    FROM teams
),
legs AS (
    SELECT
        team,
        game_id                                                   AS next_game_id,
        LAG(airport)   OVER season                                AS origin,
        airport                                                   AS destination,
        -- Teams fly after a game; the opening flight leaves the day before game one.
        COALESCE(LAG(stop_date) OVER season, stop_date - 1)       AS flight_date
    FROM stops
    WINDOW season AS (PARTITION BY team ORDER BY seq, stop_date)
)
SELECT
    l.team,
    l.flight_date,
    l.origin,
    l.destination,
    l.next_game_id,
    -- Great-circle distance in miles (haversine formula)
    ROUND(2 * 3958.8 * ASIN(SQRT(
        POWER(SIN(RADIANS(d.lat - o.lat) / 2), 2)
        + COS(RADIANS(o.lat)) * COS(RADIANS(d.lat)) * POWER(SIN(RADIANS(d.lon - o.lon) / 2), 2)
    )))::INTEGER                                                  AS miles
FROM legs l
JOIN airports o ON o.airport = l.origin
JOIN airports d ON d.airport = l.destination
WHERE l.origin <> l.destination;
