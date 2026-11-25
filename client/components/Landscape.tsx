// Decorative mountains behind every screen; colours come from the theme
function Landscape() {
  return (
    <div className="landscape" aria-hidden="true">
      <div className="glow" />
      <div className="mountain far" />
      <div className="mountain middle" />
      <div className="mountain near" />
      <div className="mist" />
    </div>
  )
}

export default Landscape
