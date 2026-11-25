// Pseudocode:
//   render empty layered divs (glow, three mountains, mist)
//   -> the CSS draws and colours them from the current theme
//   -> hidden from screen readers because it is decoration only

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
