import { Component } from "preact";
import { route } from "preact-router";
import { AppContext, type AppContextValue } from "../context";
import { gameDateString } from "../time";
import { addMonths, monthGrid, monthOf } from "../../shared/calendar";
import type { CalendarDay, CalendarResponse } from "../../shared/types";
import { cx } from "../cx";
import { Icon } from "../components/icons";

interface State {
  month: string;
  loading: boolean;
  error: string | null;
  data: CalendarResponse | null;
}

interface Props {
  /** Route param for `/calendar/:date` — open on that date's month. */
  date?: string;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Toughness band for a day's answer total (1 = fewest words = toughest). */
function toughBand(total: number): number | null {
  if (total <= 20) return 1;
  if (total <= 30) return 2;
  if (total <= 40) return 3;
  if (total <= 50) return 4;
  return null;
}

function monthLabel(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${year}`;
}

/**
 * A full-area month calendar. Each day shows whether the viewer played (🐢) or
 * found every word (👑); tougher games (fewer answers) are shaded brighter. The
 * last day played is ringed, and Today/Last-played jump buttons are provided.
 */
export class CalendarScreen extends Component<Props, State> {
  static contextType = AppContext;

  state: State = {
    month: monthOf(this.props.date ?? gameDateString()),
    loading: true,
    error: null,
    data: null,
  };
  private alive = true;
  /** Cancels an in-flight load when a newer one starts or we unmount. */
  private abort?: AbortController;

  componentDidMount(): void {
    this.load(this.state.month);
  }

  componentWillReceiveProps(next: Props): void {
    if (next.date !== this.props.date) {
      this.load(next.date ? monthOf(next.date) : monthOf(gameDateString()));
    }
  }

  componentWillUnmount(): void {
    this.alive = false;
    this.abort?.abort();
  }

  private load(month: string): void {
    this.alive = true;
    this.abort?.abort();
    const abort = new AbortController();
    this.abort = abort;
    this.setState({ month, loading: true, error: null });
    const { api } = this.context as AppContextValue;
    api
      .getCalendar(month, abort.signal)
      .then((data) => {
        if (this.alive && !abort.signal.aborted) this.setState({ data, loading: false });
      })
      .catch(() => {
        if (abort.signal.aborted) return;
        if (this.alive) this.setState({ loading: false, error: "Could not load the calendar." });
      });
  }

  private open = (date: string): void => {
    route(date === gameDateString() ? "/" : `/play/${date}`);
  };

  render() {
    const { month, loading, error, data } = this.state;
    const today = gameDateString();
    const byDate = new Map<string, CalendarDay>((data?.days ?? []).map((d) => [d.date, d]));
    const lastPlayed = data?.lastPlayed ?? null;
    const maxMonth = data ? monthOf(data.maxDate) : null;

    return (
      <div class="cal">
        <div class="cal__head">
          <button
            type="button"
            class="cal__nav"
            aria-label="Previous month"
            onClick={() => this.load(addMonths(month, -1))}
          >
            <Icon name="back" size={18} />
          </button>
          <span class="cal__month">{monthLabel(month)}</span>
          <button
            type="button"
            class="cal__nav cal__nav--next"
            aria-label="Next month"
            disabled={maxMonth !== null && month >= maxMonth}
            onClick={() => this.load(addMonths(month, 1))}
          >
            <Icon name="back" size={18} />
          </button>
        </div>

        <div class="cal__actions">
          <button type="button" class="btn btn--tiny" onClick={() => this.load(monthOf(today))}>
            Today
          </button>
          <button
            type="button"
            class="btn btn--tiny"
            disabled={!lastPlayed}
            onClick={() => lastPlayed && this.load(monthOf(lastPlayed))}
          >
            Last played
          </button>
          <span class="cal__legend muted">🐢 played · 👑 all · brighter = tougher</span>
        </div>

        <div class="cal__weekdays">
          {WEEKDAYS.map((day) => (
            <span class="cal__wd" key={day}>
              {day}
            </span>
          ))}
        </div>

        {error ? (
          <p class="error">{error}</p>
        ) : loading ? (
          <p class="muted">Loading…</p>
        ) : (
          <div class="cal__grid">
            {monthGrid(month).map((cell, index) => {
              if (!cell) return <span class="cal__day cal__day--empty" key={`empty-${index}`} />;
              const day = byDate.get(cell);
              const out = !data || cell > data.maxDate;
              const band = day ? toughBand(day.total) : null;
              const play = day?.play ?? null;
              return (
                <button
                  type="button"
                  key={cell}
                  class={cx(
                    "cal__day",
                    cell === today && "cal__day--today",
                    cell === lastPlayed && cell !== today && "cal__day--last",
                    play && "cal__day--played",
                    play?.crown && "cal__day--crown",
                    band != null && `cal__day--tough-${band}`,
                    out && "cal__day--out",
                  )}
                  disabled={out}
                  title={
                    day
                      ? `${cell} · ${day.total} words${play ? ` · ${play.score} pts` : ""}${day.revealed ? " · revealed" : ""}`
                      : cell
                  }
                  onClick={() => !out && this.open(cell)}
                >
                  <span class="cal__num">{Number(cell.slice(8))}</span>
                  {play && <span class="cal__mark">{play.crown ? "👑" : "🐢"}</span>}
                  {day?.revealed && (
                    <span class="cal__eye" title="Revealed">
                      <Icon name="eye" size={12} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
}
