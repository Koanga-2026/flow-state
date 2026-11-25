// Pseudocode:
//   render the home screen heading and the short welcome text

function Intro() {
  return (
    <div className="intro">
      <div className="eyebrow">
        <span />
        FIND YOUR RHYTHM
      </div>
      <h1>
        Less noise.
        <br />
        More <em>flow.</em>
      </h1>
      <p>
        Make room for one thing at a time.
        <br />
        Set your pace. Settle in. Begin.
      </p>
    </div>
  )
}

export default Intro
