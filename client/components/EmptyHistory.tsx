// Pseudocode:
//   render a friendly placeholder for when the session log is empty

function EmptyHistory() {
  return (
    <div className="empty">
      <span>◒</span>
      <div>
        Your first moment is waiting.
        <p>Completed sessions will find a home here.</p>
      </div>
    </div>
  )
}

export default EmptyHistory
