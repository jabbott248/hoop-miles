-- Trade two teams' places in the league. Each takes over the other's division
-- and schedule; run it again with other teams to stack more swaps.
-- $1 and $2 are the two team codes, e.g. 'MIN' and 'BOS'.
UPDATE assignment AS a
SET slot = b.slot
FROM assignment AS b
WHERE a.team IN ($1, $2)
  AND b.team IN ($1, $2)
  AND a.team <> b.team;
