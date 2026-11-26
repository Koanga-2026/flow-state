// Pseudocode:
//   render the home screen heading and the short welcome text

function Intro() {
  return (
    <div className="intro">
      <div className="eyebrow">
        <span />
      </div>
      <h1>
        <span className="intro-brand">Flowstate.</span>
        <br />
        More <em>flow.</em>
      </h1>
    </div>
  )
}

export default Intro
