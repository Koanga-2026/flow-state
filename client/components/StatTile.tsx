interface Props {
  value: string
  label: string
  isFeatured?: boolean
}

// Pseudocode: a big number with a small label underneath. The featured
// tile (the streak) is larger and in the theme's accent colour.
function StatTile({ value, label, isFeatured = false }: Props) {
  return (
    <div className={isFeatured ? 'stat-tile is-featured' : 'stat-tile'}>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}

export default StatTile
