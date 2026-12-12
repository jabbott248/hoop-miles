-- Airports on the map, sized by team flights landing there
-- ($1 = '' for all teams, or one team's code to show only its stops).
WITH arrivals AS (
    SELECT destination AS airport, COUNT(*) AS arrivals
    FROM flights
    WHERE $1 = '' OR team = $1
    GROUP BY destination
)
SELECT
    ap.airport,
    ap.name,
    ap.city,
    ap.lat,
    ap.lon,
    COALESCE(ar.arrivals, 0)::INTEGER                          AS arrivals,
    -- Which teams call this airport home (two in New York and Los Angeles)
    string_agg(l.short_name, ' & ' ORDER BY l.short_name)      AS home_of,
    bool_or(l.team = $1)                                       AS is_selected_home
FROM airports ap
LEFT JOIN arrivals ar USING (airport)
LEFT JOIN league l    ON l.home_airport = ap.airport
GROUP BY ALL
HAVING COALESCE(ar.arrivals, 0) > 0 OR bool_or(l.team = $1)
ORDER BY arrivals DESC;
