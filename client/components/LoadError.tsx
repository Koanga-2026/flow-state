// Pseudocode:
//   say in plain words that something didn't load
//   offer a "Try again" button that asks for it again

interface Props {
  message: string
  onRetry: () => void
}

function LoadError({ message, onRetry }: Props) {
  return (
    <div className="load-error" role="alert">
      <p className="empty">{message}</p>
      <button type="button" className="quiet" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}

export default LoadError
