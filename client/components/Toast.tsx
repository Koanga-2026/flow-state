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
