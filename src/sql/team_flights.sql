-- Every flight one team took, in order, with the game it flew to.
SELECT
    strftime(f.flight_date, '%Y-%m-%d')            AS flight_date,
    f.origin,
    o.city                                         AS origin_city,
    f.destination,
    d.city                                         AS destination_city,
    f.miles,
    SUM(f.miles) OVER (ORDER BY f.flight_date, f.next_game_id NULLS LAST)::INTEGER AS season_miles,
    CASE
        WHEN f.next_game_id IS NULL THEN 'Season over: flight home'
        WHEN g.is_home AND g.airport = t.home_airport THEN 'Home vs ' || g.opponent
        WHEN g.is_home THEN 'vs ' || g.opponent || ' (' || g.city || ')'
        ELSE '@ ' || g.opponent || ' (' || g.city || ')'
    END                                            AS next_game
FROM flights f
JOIN teams t    ON t.team = f.team
JOIN airports o ON o.airport = f.origin
JOIN airports d ON d.airport = f.destination
LEFT JOIN team_games g ON g.game_id = f.next_game_id AND g.team = f.team
WHERE f.team = ?
ORDER BY f.flight_date, f.next_game_id NULLS LAST;
