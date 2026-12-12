export type TeamSummary = {
  rank: number
  team: string
  name: string
  short_name: string
  conference: string
  division: string
  is_swapped: boolean
  logo: string
  logo_dark: string
  miles: number
  miles_change: number
  flights: number
  longest_flight: number
  back_to_backs: number
  back_to_backs_with_flight: number
}

export type Flight = {
  flight_date: string
  origin: string
  origin_city: string
  destination: string
  destination_city: string
  miles: number
  season_miles: number
  next_game: string
}

/** One division swap the user made: the two teams traded places. */
export type Swap = {
  a: string
  b: string
}
