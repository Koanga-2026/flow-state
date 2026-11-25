// Pseudocode:
//   if the thing thrown is an Error -> use its message
//   otherwise -> use a friendly fallback message

export default function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.'
}
