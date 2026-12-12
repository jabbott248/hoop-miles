type Props = {
  logo: string
  logoDark: string
  size?: number
}

/** Team logo that switches to the dark-background version in dark mode. */
export function TeamLogo({ logo, logoDark, size = 24 }: Props) {
  return (
    <picture className="team-logo">
      <source media="(prefers-color-scheme: dark)" srcSet={logoDark} />
      <img src={logo} alt="" width={size} height={size} loading="lazy" />
    </picture>
  )
}
