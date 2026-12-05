import { Component } from "preact";
import { AppContext, type AppContextValue } from "../context";
import type { Definition } from "../../shared/types";
import { Modal } from "./Modal";

interface Props {
  /** The word to look up. */
  word: string;
  onClose: () => void;
}

interface State {
  loading: boolean;
  definitions: Definition[];
  error: string | null;
}

/**
 * Looks a word up in the public dictionary and shows the brief definitions in a
 * modal. Shared by the word list and the game board's last-accepted word.
 */
export class DefinitionModal extends Component<Props, State> {
  static contextType = AppContext;

  state: State = { loading: true, definitions: [], error: null };

  private alive = true;
  /** Bumped on each lookup so a slower earlier response can't overwrite a newer one. */
  private seq = 0;

  componentDidMount(): void {
    void this.load(this.props.word);
  }

  componentWillReceiveProps(next: Props): void {
    if (next.word !== this.props.word) void this.load(next.word);
  }

  componentWillUnmount(): void {
    this.alive = false;
  }

  private async load(word: string): Promise<void> {
    const seq = ++this.seq;
    this.setState({ loading: true, definitions: [], error: null });
    const { api } = this.context as AppContextValue;
    try {
      const result = await api.define(word);
      if (!this.alive || seq !== this.seq) return;
      this.setState({ loading: false, definitions: result.definitions, error: null });
    } catch (error) {
      if (!this.alive || seq !== this.seq) return;
      this.setState({
        loading: false,
        definitions: [],
        error: error instanceof Error ? error.message : "Could not look that up.",
      });
    }
  }

  render() {
    const { word, onClose } = this.props;
    const { loading, definitions, error } = this.state;
    return (
      <Modal title={word} onClose={onClose}>
        {loading ? (
          <p class="muted">Looking up…</p>
        ) : error ? (
          <p class="error">{error}</p>
        ) : definitions.length === 0 ? (
          <p class="muted">No definition found.</p>
        ) : (
          <ol class="defs">
            {definitions.map((entry, index) => (
              <li class="defs__item" key={index}>
                {entry.partOfSpeech && <span class="defs__pos">{entry.partOfSpeech}</span>}
                <span class="defs__text">{entry.definition}</span>
                {entry.example && <span class="defs__example">“{entry.example}”</span>}
              </li>
            ))}
          </ol>
        )}
      </Modal>
    );
  }
}
