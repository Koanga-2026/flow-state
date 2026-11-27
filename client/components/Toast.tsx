// Pseudocode:
//   if there is a message -> show it in a small pop-up
//   otherwise -> hide the pop-up
//   screen readers announce each new message
//   keep the live region mounted, including when empty, for reliable announcements

interface Props {
  message: string
}

// role="status" makes screen readers announce the message
function Toast({ message }: Props) {
  return (
    <div id="toast" role="status" aria-atomic="true">
      {message}
    </div>
  )
}

export default Toast
