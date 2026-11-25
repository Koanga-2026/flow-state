import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Theme } from '../../models/session'

interface Props {
  theme: Theme
  disabled: boolean
  onThemeChange: (theme: Theme) => void
  onStart: (focus: number, rest: number) => void
}

export function SetupForm({ theme, disabled, onThemeChange, onStart }: Props) {
  const [focus, setFocus] = useState('25')
  const [rest, setRest] = useState('5')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onStart(Number(focus), Number(rest))
  }
  return (
    <section id="home">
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
      <form id="setup" className="setup card" onSubmit={submit}>
        <div className="card-top">
          <span>YOUR NEXT SESSION</span>
          <span className="tiny-icon">✳</span>
        </div>
        <h2>A little intention goes a long way.</h2>
        <p className="session-preview">
          {focus || '—'} min focus · {rest || '—'} min break ·{' '}
          {theme[0].toUpperCase() + theme.slice(1)}
        </p>
        <details className="customise-session">
          <summary>
            Customise session <span aria-hidden="true">＋</span>
          </summary>
          <div className="customise-content">
            <fieldset disabled={disabled} className="session-presets">
              <legend>FIND YOUR PACE</legend>
              <div className="preset-options">
                {[
                  { label: 'Quick', focus: 15, rest: 3 },
                  { label: 'Classic', focus: 25, rest: 5 },
                  { label: 'Deep', focus: 50, rest: 10 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="preset"
                    aria-pressed={
                      Number(focus) === preset.focus &&
                      Number(rest) === preset.rest
                    }
                    onClick={() => {
                      setFocus(String(preset.focus))
                      setRest(String(preset.rest))
                    }}
                  >
                    {preset.label}
                    <small>
                      {preset.focus} / {preset.rest} min
                    </small>
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="intervals">
              <label>
                Focus time
                <div className="number-input">
                  <input
                    id="focus"
                    type="number"
                    min="1"
                    max="180"
                    required
                    disabled={disabled}
                    value={focus}
                    onChange={(event) => setFocus(event.target.value)}
                  />
                  <span>min</span>
                </div>
              </label>
              <span className="interval-divider">/</span>
              <label>
                Break time
                <div className="number-input">
                  <input
                    id="rest"
                    type="number"
                    min="1"
                    max="60"
                    required
                    disabled={disabled}
                    value={rest}
                    onChange={(event) => setRest(event.target.value)}
                  />
                  <span>min</span>
                </div>
              </label>
            </div>
            <fieldset disabled={disabled}>
              <legend>CHOOSE YOUR ATMOSPHERE</legend>
              <div className="themes">
                {(['forest', 'ocean', 'dusk'] as const).map((scene) => (
                  <button
                    key={scene}
                    type="button"
                    data-scene={scene}
                    className={`scene${theme === scene ? ' selected' : ''}`}
                    aria-pressed={theme === scene}
                    onClick={() => onThemeChange(scene)}
                  >
                    <span className={`swatch ${scene}`} />
                    {scene[0].toUpperCase() + scene.slice(1)}
                  </button>
                ))}
              </div>
            </fieldset>
            <p className="customise-note">
              Lo-fi plays during focus, meditation during breaks. Use the Sound
              on/off button to mute music.
            </p>
            <p className="customise-note">
              Focus: 1–180 minutes. Break: 1–60 minutes.
            </p>
          </div>
        </details>
        <button
          type="submit"
          className="primary"
          id="start"
          disabled={disabled}
        >
          Begin focus <span>↗</span>
        </button>
        <p className="small-note">A fresh start, whenever you need one.</p>
      </form>
    </section>
  )
}
