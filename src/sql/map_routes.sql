-- Every route flown, for the whole league or one team ($1 = '' for all teams).
-- A→B and B→A count as the same route, so the map draws one arc per pair.
SELECT
    LEAST(f.origin, f.destination)    AS airport_a,
    GREATEST(f.origin, f.destination) AS airport_b,
    ANY_VALUE(a.lat)                  AS lat_a,
    ANY_VALUE(a.lon)                  AS lon_a,
    ANY_VALUE(b.lat)                  AS lat_b,
    ANY_VALUE(b.lon)                  AS lon_b,
    ANY_VALUE(f.miles)                AS miles,
    COUNT(*)::INTEGER                 AS flights
FROM flights f
JOIN airports a ON a.airport = LEAST(f.origin, f.destination)
JOIN airports b ON b.airport = GREATEST(f.origin, f.destination)
WHERE $1 = '' OR f.team = $1
GROUP BY airport_a, airport_b
ORDER BY flights;
