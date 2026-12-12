-- Season travel for every team, most miles first.
WITH travel AS (
    SELECT
        team,
        COUNT(*)   AS flights,
        SUM(miles) AS miles,
        MAX(miles) AS longest_flight
    FROM flights
    GROUP BY team
),
rest AS (
    SELECT
        team,
        is_home,
        airport,
        date_diff('day', LAG(game_date) OVER w, game_date) AS days_since_last_game,
        LAG(airport) OVER w                                 AS last_airport
    FROM team_games
    WINDOW w AS (PARTITION BY team ORDER BY game_date)
),
back_to_backs AS (
    SELECT
        team,
        COUNT(*) FILTER (WHERE days_since_last_game = 1)                            AS back_to_backs,
        COUNT(*) FILTER (WHERE days_since_last_game = 1 AND airport <> last_airport) AS back_to_backs_with_flight
    FROM rest
    GROUP BY team
)
SELECT
    RANK() OVER (ORDER BY tr.miles DESC)::INTEGER AS rank,
    t.team,
    t.name,
    t.conference,
    t.division,
    tr.miles::INTEGER                             AS miles,
    tr.flights::INTEGER                           AS flights,
    tr.longest_flight::INTEGER                    AS longest_flight,
    b.back_to_backs::INTEGER                      AS back_to_backs,
    b.back_to_backs_with_flight::INTEGER          AS back_to_backs_with_flight
FROM teams t
JOIN travel tr       USING (team)
JOIN back_to_backs b USING (team)
ORDER BY miles DESC;
