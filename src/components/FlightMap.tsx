import { geoConicConformal, geoPath } from 'd3-geo'
import type { Feature, FeatureCollection, MultiLineString } from 'geojson'
import { useEffect, useMemo, useState } from 'react'
import { feature, mesh } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { query } from '../db'
import { fmt } from '../format'
import mapAirportsSql from '../sql/map_airports.sql?raw'
import mapRoutesSql from '../sql/map_routes.sql?raw'
import { SqlPanel } from './SqlPanel'

type Route = {
  airport_a: string
  airport_b: string
  lat_a: number
  lon_a: number
  lat_b: number
  lon_b: number
  miles: number
  flights: number
}

type MapAirport = {
  airport: string
  name: string
  city: string
  lat: number
  lon: number
  arrivals: number
  home_of: string | null
  is_selected_home: boolean
}

type Basemap = {
  countries: FeatureCollection
  nation: Feature
  stateBorders: MultiLineString
}

type Props = {
  /** Team code to show, or null for every team. */
  team: string | null
  teamName?: string
  /** Changes whenever the league changes, so the map is re-queried. */
  version: number
}

const WIDTH = 960
const HEIGHT = 560
const EUROPE = new Set(['BER', 'LHR'])

// Lambert conformal conic centered on North America, sized to fit every
// game city from Portland to Miami and south to Mexico City.
const projection = geoConicConformal()
  .parallels([29.5, 45.5])
  .rotate([96, 0])
  .fitExtent(
    [
      [24, 16],
      [WIDTH - 24, HEIGHT - 16],
    ],
    {
      type: 'MultiPoint',
      coordinates: [
        [-123.5, 48.5],
        [-69, 46],
        [-80, 24.5],
        [-99.5, 18.5],
        [-117.5, 32],
      ],
    },
  )
  .clipExtent([
    [0, 0],
    [WIDTH, HEIGHT],
  ])
const path = geoPath(projection)

// Outline data is loaded once, on first use, to keep the initial page small.
let basemapPromise: Promise<Basemap> | null = null
function loadBasemap(): Promise<Basemap> {
  basemapPromise ??= Promise.all([import('world-atlas/countries-110m.json'), import('us-atlas/states-10m.json')]).then(
    ([world, us]) => {
      const worldTopo = world.default as unknown as Topology<{ countries: GeometryCollection }>
      const usTopo = us.default as unknown as Topology<{ nation: GeometryCollection; states: GeometryCollection }>
      const countries = feature(worldTopo, worldTopo.objects.countries) as FeatureCollection
      // The US comes from the more detailed us-atlas outline instead.
      countries.features = countries.features.filter((f) => f.id !== '840')
      return {
        countries,
        nation: (feature(usTopo, usTopo.objects.nation) as FeatureCollection).features[0],
        stateBorders: mesh(usTopo, usTopo.objects.states, (a, b) => a !== b),
      }
    },
  )
  return basemapPromise
}

/** Flight paths over a plain map of North America, for the league or one team. */
export function FlightMap({ team, teamName, version }: Props) {
  const [basemap, setBasemap] = useState<Basemap | null>(null)
  const [routes, setRoutes] = useState<Route[]>([])
  const [airports, setAirports] = useState<MapAirport[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadBasemap()
      .then(setBasemap)
      .catch((err: unknown) => setError(String(err)))
  }, [])

  useEffect(() => {
    let cancelled = false
    const code = team ?? ''
    Promise.all([query<Route>(mapRoutesSql, code), query<MapAirport>(mapAirportsSql, code)])
      .then(([r, a]) => {
        if (cancelled) return
        setRoutes(r)
        setAirports(a)
      })
      .catch((err: unknown) => !cancelled && setError(String(err)))
    return () => {
      cancelled = true
    }
  }, [team, version])

  const maxFlights = useMemo(() => Math.max(1, ...routes.map((r) => r.flights)), [routes])
  const europeTrips = routes.filter((r) => EUROPE.has(r.airport_a) || EUROPE.has(r.airport_b))
  const totalFlights = routes.reduce((sum, r) => sum + r.flights, 0)
  const single = team !== null

  if (error) return <p className="status">Could not draw the map: {error}</p>

  return (
    <figure className={`flight-map${single ? ' single-team' : ''}`}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={
          single
            ? `Map of ${teamName}'s ${totalFlights} flights between ${airports.length} airports`
            : `Map of ${fmt(totalFlights)} flights on ${routes.length} routes across the league`
        }
      >
        {basemap && (
          <g className="basemap">
            {basemap.countries.features.map((f, i) => (
              <path key={i} d={path(f) ?? undefined} className="land" />
            ))}
            <path d={path(basemap.nation) ?? undefined} className="land" />
            <path d={path(basemap.stateBorders) ?? undefined} className="state-borders" />
          </g>
        )}

        <g className="routes">
          {routes.map((r) => {
            const share = r.flights / maxFlights
            return (
              <path
                key={`${r.airport_a}-${r.airport_b}`}
                d={
                  path({
                    type: 'LineString',
                    coordinates: [
                      [r.lon_a, r.lat_a],
                      [r.lon_b, r.lat_b],
                    ],
                  }) ?? undefined
                }
                className="route"
                style={
                  single
                    ? { strokeWidth: 1.4 + share * 1.6 }
                    : { strokeWidth: 0.5 + share * 3, strokeOpacity: 0.18 + share * 0.6 }
                }
              >
                <title>
                  {`${r.airport_a} ↔ ${r.airport_b}: ${r.flights} flight${r.flights === 1 ? '' : 's'}, ${fmt(r.miles)} mi each`}
                </title>
              </path>
            )
          })}
        </g>

        <g className="airports">
          {airports.map((a) => {
            const point = projection([a.lon, a.lat])
            if (!point || point[0] < 0 || point[0] > WIDTH) return null
            const r = single ? 3 + Math.sqrt(a.arrivals) * 1.1 : 2 + Math.sqrt(a.arrivals) * 0.45
            return (
              <g key={a.airport} transform={`translate(${point[0]},${point[1]})`}>
                <circle r={r} className={`airport${a.is_selected_home ? ' home' : ''}`}>
                  <title>
                    {`${a.airport} · ${a.name}\n${a.arrivals} team arrival${a.arrivals === 1 ? '' : 's'}`}
                    {a.home_of ? `\nHome of the ${a.home_of}` : ''}
                  </title>
                </circle>
                <text x={r + 3} y={4} className="airport-label">
                  {a.airport}
                </text>
              </g>
            )
          })}
        </g>
      </svg>
      <figcaption>
        {single
          ? `${teamName}: ${totalFlights} flights. Thicker lines are routes flown more than once.`
          : `Every route flown in the league: ${fmt(totalFlights)} flights. Busier routes are bolder; hover a line or dot for details.`}
        {europeTrips.length > 0 &&
          ` Flights to Berlin and London continue off the right edge of the map.`}
      </figcaption>
      <SqlPanel title="View the SQL behind the map" sql={`${mapRoutesSql.trim()}\n\n${mapAirportsSql.trim()}`} />
    </figure>
  )
}
