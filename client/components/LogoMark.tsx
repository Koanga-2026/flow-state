// Pseudocode:
//   draw the Flowstate symbol: three waves that make an F
//   fill with the surrounding text colour so it matches wherever it sits
//   hide it from screen readers, since the wordmark beside it already says the name

function LogoMark() {
  return (
    <svg
      className="logo-mark"
      viewBox="100 54 328 402"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M104 116C146 76 206 66 264 82C328 99 386 91 424 58C409 112 367 147 309 150C246 153 188 128 139 143C123 148 111 157 104 168Z" />
      <path d="M104 230C145 190 204 181 262 196C319 211 369 207 405 183C389 231 350 262 298 266C239 270 184 245 137 258C121 263 110 272 104 282Z" />
      <path d="M104 344C124 310 158 292 199 292C224 292 247 297 267 306C244 332 220 346 193 352C164 359 145 379 132 408C119 434 109 448 104 452Z" />
    </svg>
  )
}

export default LogoMark
