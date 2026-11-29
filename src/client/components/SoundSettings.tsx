import { Component } from "preact";
import { click, getOctave, getVolume, setOctave, setVolume, type Octave } from "../sound";

const OCTAVES: Octave[] = ["low", "med", "high"];
const LABELS: Record<Octave, string> = { low: "Low", med: "Med", high: "High" };

/** Volume (0 = mute; internal, not the system volume) and octave sliders. */
export class SoundSettings extends Component<Record<string, never>, { volume: number; octave: Octave }> {
  state = { volume: getVolume(), octave: getOctave() };

  render() {
    const { volume, octave } = this.state;
    return (
      <div class="sound">
        <label class="sound__field">
          <span class="sound__label">
            Volume
            <span class="muted">
              {volume === 0 ? " · muted" : ` · ${Math.round(volume * 100)}%`}
            </span>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={String(Math.round(volume * 100))}
            onInput={(event) => {
              const next = Number((event.target as HTMLInputElement).value) / 100;
              setVolume(next);
              this.setState({ volume: next });
            }}
            onChange={() => click(0)}
          />
        </label>

        <label class="sound__field">
          <span class="sound__label">
            Octave<span class="muted"> · {LABELS[octave]}</span>
          </span>
          <input
            type="range"
            min="0"
            max="2"
            step="1"
            value={String(OCTAVES.indexOf(octave))}
            onInput={(event) => {
              const next = OCTAVES[Number((event.target as HTMLInputElement).value)] ?? "med";
              setOctave(next);
              this.setState({ octave: next });
              click(0);
            }}
          />
          <span class="sound__ticks">
            <span>Low</span>
            <span>Med</span>
            <span>High</span>
          </span>
        </label>
      </div>
    );
  }
}
