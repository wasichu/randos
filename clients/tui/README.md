# randos terminal client

A terminal client for [randos](../../README.md): choose languages, get
matched, and talk, with audio through the Rust media helper
(`native/`, run as a Port): echo cancellation (headphones recommended, not
required), mute (`m`), mic and speaker choice (`i` / `o` on the idle
screen), live audio meters, and STUN/TURN (UDP, or TLS when UDP is
blocked), so it works across networks and with browser users. Without the
helper it's text-only and meets only other text-only clients.

```bash
just tui                      # from the repo root: the local dev server (just dev)
cd clients/tui && mix tui --url wss://randos.slowinput.org/participant/websocket
mix tui --check               # is the audio helper there and working?
```

Keys are shown at the bottom of the screen; `q` quits. On the idle screen,
`s` shows the server's status (the same as the website's `/status` page:
whether the relay works, and today's call counts); `s` or Esc goes back.
`t` shows a mic level meter (the mic test). `v` invites someone you know:
a one-time link to send them, `y` copies it (the system's clipboard
command, else the terminal's, OSC 52; over SSH always the terminal's),
`c` or Esc withdraws it. `j` joins through a link (or paste one on the idle screen):
the prompt takes every key, Tab ticks the 18+ box, Enter joins, Esc
closes it.
`RANDOS_FAKE_AUDIO=1` swaps the mic for a test tone and the speaker for
nothing (for screenshots and demos, `just screenshots`; your rando would
hear a beep). Logs go to
`tmp/tui.log` (an installed copy: `~/.cache/randos/tui.log` on Linux,
`~/Library/Caches/randos/tui.log` on macOS).

On both language rows, ←→ moves through languages and space checks or unchecks
one. Pick every language you're happy to speak and hear. For a random call,
the server chooses one speaking language per person and shows it beside the
meters; your full choices remain for the next search. Existing settings with
one speaking language still load. Deploy the updated server before this client;
see the [channel contract](../../docs/architecture/participant_channel.md).

The TUI speaks your language too: it starts in your system's
(`LC_ALL`, `LC_MESSAGES`, `LANG`), else English, and `l` on the start
screen opens a picker: arrows move, Enter applies/saves, Esc cancels. Its text is translated by machine, as the
website's is (`tools/translate`, `--catalog tui`); the server's own
words (errors, the status screen) come in the same language, and switch
with it. The command line's own help
(`--help`, `--check`) stays in English.

Your choices are kept for next time in a small settings file on your own
computer (nothing about it goes to the server): the languages, the
TUI's own language, that you confirmed the 18+ notice, and the mic and
speaker (`i`/`o`). It's
`tmp/tui-config.json` for `mix tui`, and in an installed copy
`~/.config/randos/config.json` on Linux or
`~/Library/Application Support/randos/config.json` on macOS (the idle
screen shows where). To manage it:

```bash
randos --settings         # where it is, and what's in it
randos --edit-settings    # open it in $VISUAL / $EDITOR (vi if neither is set)
randos --reset-settings   # forget it; the next start begins fresh
```

## Local input diagnosis

If the idle mic test works but a call is silent, use the opt-in numeric
[local audio diagnostics](../../docs/development.md#local-audio-diagnostics).
They distinguish raw capture, echo cancellation and transmitted input; they
never record audio or send diagnostics to the server. The main header shows
**Voice masking on** whenever a profile is selected, with its style and tone
beneath it, using the frozen profile while in a call. With masking off, the
header shows **Voice masking · Off** during search and audio calls.
`b` opens the masking
panel, starting with the recognition limitation; `p` explicitly starts/stops
local listening through the selected speaker. Its live meter and peak stay
visible only in the panel while it is open. `-/+` adjusts **Preview volume**
from 1 to 9 while listening, or before starting. It lasts for this session and
affects only what you hear locally; it does not change the voice sent in calls.
Off hides the unused tone option. Headphones are
recommended for this listening preview, but are not required by the helper.

## Installable builds

`just tui-release` (repo root) builds `dist/randos-VERSION-OS-ARCH.tar.gz`:
a `mix release` directory with ERTS, the app, the media helper (in the
app's `priv/`), and `bin/randos`, the command people run (`Tui.CLI`: `--url`,
`--check`, `--version`, `--help`, and the settings flags above). Unpacked anywhere it runs as is, and
it defaults to production (`config/config.exs`; `mix tui` defaults to the
local dev server). A release named `randos` would own `bin/randos` itself,
so the release is `randos_tui` and `bin/randos` is a small wrapper that
follows symlinks (Homebrew links it into place). Pushing a `v*` tag builds
the macOS arm64 and Linux x86_64 archives in CI and attaches them to a
GitHub release (`.github/workflows/release.yml`).

It speaks the public participant channel protocol,
[`docs/architecture/participant_channel.md`](../../docs/architecture/participant_channel.md),
and is written against that document only.

- `Tui.Model` — pure view model: folds server messages and keys into what's
  shown, returns channel pushes as commands
- `Tui.Connection` — Slipstream client for the channel
- `Tui.App` — the ex_ratatui app (callbacks and state); `Tui.View` — its
  screens, pure functions of that state
- `Tui.Media` — owns the media helper's Port; `Tui.Media.State` — local
  audio state (mic test, call audio, devices), pure
- `Tui.CLI` — the `randos` command (`mix tui` and `bin/randos`)
- `Tui.Clipboard` — copies an invitation link (`y`)
- `Tui.Gettext`, `Tui.Language` — the interface's translations and which
  language; `Tui.Width` — terminal cell widths; `Tui.Terminal`,
  `Tui.Bidi` — right-to-left text, reordered where the terminal doesn't

Tests: `mix test` (unit, app under ex_ratatui's test mode, connection against
`Slipstream.SocketTest`); `just tui-smoke` from the repo root for two real
clients against a server.
