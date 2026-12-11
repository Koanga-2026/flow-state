// Pseudocode:
//   render a friendly placeholder for when the session log is empty,
//   pointing to where a first session starts

function EmptyHistory() {
  return (
    <p className="empty">
      No completed sessions yet. Your first one will appear here once you finish
      it. <a href="#home">Start a session</a>
    </p>
  )
}

export default EmptyHistory
