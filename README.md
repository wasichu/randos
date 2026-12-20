<p align="center">
  <img src="priv/static/images/logo.svg" alt="randos logo" width="96" height="96">
</p>

<h1 align="center">randos</h1>

<p align="center">
  Short, anonymous, audio-only conversations for language practice.<br>
  In your browser at <a href="https://randos.slowinput.org">randos.slowinput.org</a>, or in your terminal.
</p>

<p align="center">
  <a href="https://github.com/wasichu/randos/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/wasichu/randos"></a>
  <a href="https://github.com/wasichu/randos/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/wasichu/randos/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-blue.svg"></a>
</p>

Pick the languages you're happy to speak and hear, and randos
pairs you with a compatible stranger: a short voice call, then
you both disappear. No accounts, no profiles, no video, no pressure.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/web-call-dark.png">
  <img alt="A call on the website: your voice and your rando's as two waveforms, 9:57 remaining, with Mute, Next rando and End" src="docs/assets/web-call-light.png">
</picture>

## How it works

1. Choose every language you're happy to speak and hear. You can practise both ways (I speak Spanish, you speak English),
   both speak the same language, or just listen.
2. Confirm you're 18 or older. Calls are anonymous and unmoderated.
3. randos finds someone who speaks a language you're happy to hear and is
   happy to hear one of yours, and connects the two of you. It chooses one
   speaking language for each of you and shows it beside your waveform.
   Whoever has waited longest is matched first, and you won't be matched with the same person
   again straight away.
4. You talk for ten minutes. When time is up, you both choose whether to
   keep going, ten more minutes at a time, up to thirty. Either of you can
   end the call or move on to the next rando at any moment. If your
   network changes or drops for a moment (Wi-Fi to mobile data, a tunnel),
   the call says "Reconnecting audio…" and comes back on its own, within
   fifteen seconds, or ends if it can't.

You can also bring someone you know: "Invite someone" makes a private,
one-time link to send them (it works for 15 minutes); whoever opens it
joins a call with you, the same ten minutes and the same vote, and you
both go back to the form afterwards, never to a stranger.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/web-invite-dark.png">
  <img alt="Inviting someone on the website: a one-time link to copy and send, with how long it keeps working and a way to cancel it" src="docs/assets/web-invite-light.png">
</picture>

That's all there is. Nothing about the call is kept.

The site supports 20 languages for practice and its interface. See the
[language guide](docs/languages.md) for the list, why they were chosen and how
to add one. Change the interface language in the navigation.

Translations are machine-made, so
[/translations](https://randos.slowinput.org/translations) lists every
string next to the English: "Suggest a fix" opens a GitHub issue with
everything filled in but your fix, and a pull request follows on its own.

[randos.slowinput.org/status](https://randos.slowinput.org/status) shows
whether calls can connect right now and how many there have been today:
calls, not people.

## In your browser

Open [randos.slowinput.org](https://randos.slowinput.org) and allow the
microphone when asked. Tested in Chrome and Safari, on desktop and mobile.

### Voice masking

Expand **Voice masking** before a call to change your tone, with or without
a gentle pitch change. Choose Fuller or Brighter, then use **Hear myself**
with headphones to preview it locally. Preview stays on while you change
styles; choosing Off lets you hear your original voice.

While you’re looking for a rando, **Voice masking** shows **Off** or your
chosen style and tone. During the call, look below the connection status
to see which settings apply to your voice.

Nothing is recorded or uploaded. Masking starts off in each new session.
It changes how you sound, but people may still recognize you.

### Keyboard shortcuts

Press **?** or click **Keyboard shortcuts** below the form to show the
shortcut bar and enable the keys. Press **?** or **Esc** to hide it and
disable them. Letters work in either case.

| Key | Action |
| --- | --- |
| **C** | Open or close “I will speak in” |
| **H** | Open or close “I want to hear” |
| **A** | Toggle the 18+ acknowledgment |
| **F** | Find a rando |
| **I** | Invite someone |
| **X** | Stop looking while queued |
| **B** | Open or close Voice masking |
| **P** | Start or stop microphone preview; opens the voice panel if needed |
| **S** | Cycle Style while the voice panel is open |
| **T** | Cycle Tone while the voice panel is open |
| **M** | Mute or unmute during a call |
| **E** | End the call |
| **N** | Move to the next rando, except in invitation calls |
| **O** | Open About |
| **R** | Open Server Status |
| **L** | Open the interface-language menu |

In the language menu, use the arrow keys to move and Enter to apply.
**Esc** closes the menu before hiding shortcuts.

### What the browser remembers

- Speaking and hearing choices carry across tabs and return visits during
  the browser session.
- Once you open shortcuts, the browser remembers to show them when you return
  or change interface language. **Esc** hides them for the current visit.
- Microphone preview, masking and the 18+ checkbox reset on a fresh visit.

## In your terminal

Talk to people using randos in their browser or terminal.

### Install and run

- **macOS:** Apple Silicon.
- **Linux:** x86-64 with glibc 2.39 or newer, such as Ubuntu 24.04.

```bash
brew install wasichu/randos/randos
randos
```

On Linux without Homebrew, download the Linux archive from the
[latest release](https://github.com/wasichu/randos/releases/latest), unpack it,
and run `bin/randos`. It needs ALSA, OpenSSL 3 and the system C++ standard
library (`libstdc++6` on Ubuntu).

### Calls and shortcuts

Use the arrow keys to move through the speaking and hearing choices, Space to
check a language, and Enter to find a rando. The bottom of the screen shows
the available keys. Press **?** for help, **↑/↓** to scroll, and **Esc** to close it.

| Key | Action |
| --- | --- |
| **m** | Mute or unmute |
| **n** | Move to the next rando |
| **e** | End the call |
| **v** | Create an invitation link. **y** copies it and **c** withdraws it |
| **j** | Join an invitation. You can also paste the link on the start screen |
| **s** | Show [Server Status](https://randos.slowinput.org/status). Press **i** there for details |
| **q** | Quit |

<table>
  <tr>
    <td><img alt="The terminal client's start screen: choose the language you'll speak and the one you want to hear" src="docs/assets/tui-idle.png"></td>
    <td><img alt="A call in the terminal: your voice and your rando's as two bar meters, connected through the relay, 9:54 remaining" src="docs/assets/tui-call.png"></td>
  </tr>
  <tr>
    <td colspan="2"><img alt="Inviting someone from the terminal: the one-time link on a line of its own, with the time it has left; y copies it" src="docs/assets/tui-invite.png"></td>
  </tr>
</table>

### Voice masking

Press **b** before a call to open Voice masking. Choose a style with
**1**, **2** or **3**, and use **←/→** to change the tone.

Press **p** to start or stop local preview. You can change styles while
listening. Choose **Off** to hear your original voice. **−/+** adjusts the
preview volume, and **Esc** closes the preview.

Your choice lasts for the session and applies to your next call. While you’re
looking or in an audio call, the header shows **Off** or your style and tone.
See the [voice panel](docs/assets/tui-voice.png).

### Audio and settings

- On macOS, the first call prompts for microphone access for your terminal app.
  Echo cancellation lets you use speakers, though headphones sound best.
- On the start screen, press **t** to open or close the silent mic meter.
  Press **i** to choose a mic or **o** to choose a speaker.
- Press **l** to choose the interface language. Use the arrow keys to move,
  Enter to apply, or Esc to cancel.
- The client saves your languages, 18+ confirmation, mic and speaker locally.
  Use `randos --settings` to find the settings file, `randos --edit-settings`
  to open it, or `randos --reset-settings` to clear it.
- Run `randos --check` to test the audio helper. Logs are in
  `~/Library/Caches/randos/tui.log` on macOS or `~/.cache/randos/tui.log` on
  Linux. They never contain audio.

## Privacy

- **No accounts and no history.** There is no database: the waiting room and
  the calls exist only in the server's memory and vanish when they end.
- **The server never hears you.** Audio is encrypted between the two of
  you (WebRTC) and passes through our relay, which forwards it without
  being able to decrypt it.
- **No recording, no ads, no tracking.** The site loads nothing from other
  companies: no analytics, no fonts, no CDNs.
- **Your IP address stays between you and our servers.** Like any
  website, the server sees it while you're connected. The person you're
  talking to never does: every call goes through our relay, and the server
  strips direct addresses from everything it passes between you.

What each part sees, logs, and keeps, with the configuration behind every
claim: [privacy](docs/privacy.md).

## Why randos is like this

randos is intentionally constrained:

- no accounts
- no profiles
- no followers, feeds, streaks, ratings, or scores
- no video
- no recording
- no server-side audio access
- no permanent social graph
- no ads, no tracking, no charging

It is not a social network, a content platform, or a gamified dopamine
delivery system. It's closer to public conversational infrastructure: a
calm place where adults can briefly meet, talk, and then disappear. It
supports crosstalk, language exchange, listening practice, and casual
conversation without forcing people into rigid modes or progress loops.
The product should feel like a doorway, not a platform.

randos is free infrastructure for the language-learning community, run as a
service. Donations may be welcome someday.

## Working on randos or running your own

- [Development](docs/development.md): setting up, running it locally, the
  tests, and how the code is laid out.
- [Self-hosting](docs/self-hosting.md): running your own instance, its
  configuration, and the TURN relay.

## License

randos is free software under the GNU Affero General Public License,
version 3 or (at your option) any later version: see [`LICENSE`](LICENSE).
Anyone may use, change, and share it; if you run a modified randos for
others to use over a network, you must offer them its source too.
