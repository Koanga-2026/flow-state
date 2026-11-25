// Pseudocode:
//   if there is a message -> show it in a small pop-up
//   otherwise -> hide the pop-up
//   screen readers announce each new message

interface Props {
  message: string
}

// role="status" makes screen readers announce the message
function Toast({ message }: Props) {
  return (
    <div id="toast" role="status" hidden={!message}>
      {message}
    </div>
  )
}

export default Toast
