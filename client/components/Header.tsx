interface Props {
  isSoundOn: boolean
  onToggleSound: () => void
}

function Header({ isSoundOn, onToggleSound }: Props) {
  return (
    <header>
      <button
        id="sound"
        className="quiet"
        aria-pressed={isSoundOn}
        onClick={onToggleSound}
      >
        <span aria-hidden="true">{isSoundOn ? '◉' : '◌'}</span>{' '}
        {isSoundOn ? 'Sound on' : 'Sound off'}
      </button>
    </header>
  )
}

export default Header
