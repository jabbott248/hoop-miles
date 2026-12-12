-- Load the four source tables from the CSV files in public/data.
CREATE TABLE teams    AS SELECT * FROM read_csv('teams.csv', header = true);
CREATE TABLE venues   AS SELECT * FROM read_csv('venues.csv', header = true);
CREATE TABLE airports AS SELECT * FROM read_csv('airports.csv', header = true);
CREATE TABLE games    AS SELECT * FROM read_csv('games.csv', header = true, types = {'game_date': 'DATE', 'note': 'VARCHAR'});

-- Which team fills each team's place ("slot") in the league. Every team starts
-- in its own slot; swap.sql trades two teams' slots. A team in another team's
-- slot takes over that team's division and its schedule, playing those games
-- from its own home city.
CREATE TABLE assignment AS SELECT team AS slot, team FROM teams;

-- Teams with the conference and division of the slot they currently fill.
CREATE VIEW league AS
SELECT
    t.team,
    t.name,
    t.short_name,
    s.conference,
    s.division,
    t.home_venue,
    t.home_airport,
    t.color,
    t.logo,
    t.logo_dark,
    a.slot,
    a.slot <> a.team AS is_swapped
FROM assignment a
JOIN teams t ON t.team = a.team
JOIN teams s ON s.team = a.slot;

-- The season schedule with every slot replaced by the team filling it.
-- A home game in the slot's home arena moves to the new team's arena;
-- neutral-site games (Mexico City, Las Vegas, Berlin, London, Austin) stay put.
CREATE VIEW schedule AS
SELECT
    g.game_id,
    g.game_date,
    ah.team                                                              AS home_team,
    aa.team                                                              AS away_team,
    CASE WHEN g.venue = original_home.home_venue THEN new_home.home_venue ELSE g.venue END AS venue,
    g.note
FROM games g
JOIN assignment ah          ON ah.slot = g.home_team
JOIN assignment aa          ON aa.slot = g.away_team
JOIN teams original_home    ON original_home.team = g.home_team
JOIN teams new_home         ON new_home.team = ah.team;

-- Every game from each team's point of view, with the airport serving the arena.
CREATE VIEW team_games AS
SELECT
    t.team,
    s.game_id,
    s.game_date,
    s.home_team = t.team                                                 AS is_home,
    CASE WHEN s.home_team = t.team THEN s.away_team ELSE s.home_team END AS opponent,
    s.venue,
    v.city,
    v.airport
FROM schedule s
JOIN teams t  ON t.team IN (s.home_team, s.away_team)
JOIN venues v ON v.venue = s.venue;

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

-- Snapshot of the real season's miles (every team still in its own slot),
-- so swapped seasons can be compared against it.
CREATE TABLE actual_travel AS
SELECT team, SUM(miles)::INTEGER AS miles
FROM flights
GROUP BY team;
