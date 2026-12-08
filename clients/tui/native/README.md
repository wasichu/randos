# randos_media: the TUI's media helper

A small Rust binary the TUI runs as an Erlang Port. It owns all call media
(WebRTC via str0m, Opus, mic/speaker via cpal, echo cancellation, the voice
processor); Elixir keeps signaling and UI. Design and its history:
[`docs/architecture/tui_audio.md`](../../../docs/architecture/tui_audio.md);
the Port protocol is this README's (below).

## Loopback

```
just media-loopback            # default mic → Opus → default speaker, 20 s
randos_media --loopback [--in device|sine] [--out device|null|wav:PATH] [--seconds N]
```

`--seconds` defaults to 20. The TUI's mic test runs the same loopback over
the Port with output `null` (`t` on the idle screen, until `t` again), and
draws `loopback_levels` as a silent meter. Once a second it reports where the latency goes: device
buffers (from cpal's callback timestamps), the two rings, and the codec's
fixed 26.5 ms (one 20 ms frame plus 6.5 ms of Opus lookahead). That's the
pipeline's own latency, not an acoustic mouth-to-ear measurement. Use
headphones: the loopback plays your voice back on purpose, so it has no
echo cancellation (calls do).

Devices run at 48 kHz when they offer it. Otherwise the helper takes the
highest f32 rate with whole 20 ms frames (so Bluetooth headphones' 44.1 kHz
music mode wins over their 16 kHz call mode) and resamples each frame to and
from Opus's 48 kHz on the worker thread (`src/resample.rs`, rubato's FFT
resampler; its delay shows as `resample_ms`). The cpal callbacks only copy
into or out of lock-free rings (`ringbuf`) and bump atomics; a worker thread
does the downmix, Opus, upmix, and stats. Playback queues at most 40 ms, and
extra frames are dropped, so device clock drift can't grow the latency.

## Local diagnostics

`RANDOS_AUDIO_DIAGNOSTICS=/absolute/path/to/levels.jsonl` opts into numeric-only
call diagnostics (`src/diagnostics.rs`): raw capture and post-AEC peaks,
transmitted/received peaks, frame/packet/drop counts, queue lengths, mute and
connection state. Disabled when unset. The file opens at call startup; snapshot writes run on the call worker, never
inside cpal callbacks; there is no recording or Port/signaling extension.
The [development guide](../../../docs/development.md#local-audio-diagnostics)
owns the reproduction workflow. An unwritable diagnostic path is an explicit
call error; choose a writable local file.

## Port protocol

Each message is a 4-byte big-endian length plus a JSON object (Erlang
`{:packet, 4}`). The Elixir side is `Tui.Media` / `Tui.Media.Protocol`; the
Rust side is `src/protocol.rs`. Change all three, and this table, together.

`capabilities` returns `{"voice_masking": true, "live_audition": true, "preview_volume": true}`. The TUI checks it before
starting any selected masking or audition. Missing/unsupported capability blocks
masked capture, protecting against older helpers silently ignoring new fields.
Unmasked calls remain compatible. `live_audition` separately advertises live
preview changes; an older helper cannot claim to have applied a new selection.

Both `call_start` and `loopback_start` accept optional `masking`: absent, null
or `"off"` disables it; `"lower_resonance"`, `"lower_resonance_pitch"`,
`"higher_resonance"` and `"higher_resonance_pitch"` select fixed styles. Unknown
values fail before devices open. `loopback_start` with a selected style is the
explicit local audition (headphones recommended); the TUI uses its selected output, and stops it on
exit, Stop or before a call. Settings changes use `loopback_masking` to keep the
same input/output devices and worker open. Explicit `masking: "off"` previews
the original at the same quarter-level headroom as masked auditions; absent/null
masking preserves ordinary meter/CLI levels. `voice_ms` is the additive 140 ms frame
adapter offset when masked (zero otherwise); the codec estimate already includes
the first capture frame, so adding 160 ms would count that frame twice.
The prefill-only reduction preserves the Signalsmith core/settings and aligned
audio; devices, AEC and network still add their own delay. The browser retains
its larger asynchronous-consumer buffer. See the [latency experiment](../../../tools/voice-dsp/README.md).

Requests carry an integer `id`, and each gets exactly one reply echoing it as
`reply`, with either `ok` (a result) or `error` (a message). Events are
unsolicited and carry `event` instead.

| Request (`cmd`) | Fields | `ok` result |
| --- | --- | --- |
| `ping` | | `"pong"` |
| `capabilities` | | `{"voice_masking": true, "live_audition": true, "preview_volume": true}` |
| `devices` | | `{"inputs": [...], "outputs": [...], "default_input", "default_output"}`: device names, to pass as `device:NAME` |
| `loopback_start` | `in`: `device`\|`device:NAME`\|`sine`; `out`: `device`\|`device:NAME`\|`null`\|`wav:PATH` (`device` is the system default; a `device:NAME` that isn't there falls back to the default, and the reply's name says so) | `{"input": "...", "output": "..."}`: what was opened |
| `loopback_masking` | `masking`: a style name or `"off"`; no loopback is an error | `true`: queued, not yet applied; worker coalesces pending changes at a frame boundary |
| `loopback_volume` | `volume`: integer 1..9; requires a running explicit audition (`masking` supplied on `loopback_start`) | `true`: queued to the worker; coalesces live changes without reopening devices or resetting DSP. Level 1 preserves original monitoring level; each step adds 3 dB, up to +24 dB. Applied only after codec decode, bounded to ±1 before local playback. Mic peaks/meters, masking input headroom and calls are unchanged. |
| `loopback_stop` | | `true` (also when none was running) |
| `call_start` | `role`: `offerer`\|`answerer`; `ice_servers` (the call's, from the channel's `state`; `stun:` URLs give server-reflexive candidates, the first UDP `turn:` URL with credentials a relayed one); `in`/`out` as above (default `device`); `bind_ip` (tests: `127.0.0.1`; default: the default route's address); `relay_only` (default `false`): only the relay candidate, never a direct connection, for the call map's `ice_transport_policy` `"relay"` | `{"input", "output"}` |
| `call_signal` | `type` and `payload` of a peer's signal, exactly as the channel's `signal` push has them (`offer`, `answer`, `ice_candidate`; others are ignored) | `true` |
| `call_mute` | `muted` (boolean): send silence instead of the mic, or the mic again. RTP keeps flowing, so the peer sees a quiet call rather than a stalled one, and the `you` meter reads silence; a new call starts unmuted | `true`; `no call running` without a call |
| `call_restart` | optional `ice_servers` (fresh ones, e.g. a resume reply's): ICE restart (participant channel obligation 10; the TUI sends it as offerer when the server's `ice_generation` grows). A new UDP socket on the current route (the old address and its TURN allocation may be gone after a network change), candidates gathered again from scratch (STUN, the TURN allocation, the TLS fallback), the old ones invalidated, and a restart offer (new ICE credentials) as a `call_signal`. As answerer it only takes the servers: an answerer re-gathers by itself when an offer with new ICE credentials arrives. No new `call_state` values. str0m drops every candidate pair at a restart, so audio waits for the new checks (a second or so) | `true`; `no call running` without a call |
| `call_stop` | | `true` (also when none was running) |

One loopback or one call at a time (`loopback already running`, `call
already running`); `call_signal` without a call is `no call running`.

Errors: `loopback already running`, `unknown input ...`, device failures
(e.g. no 48 kHz config), and `invalid request: ...` for anything that doesn't
parse. A request too malformed to have an id gets `{"reply": null, "error": ...}`.

| Event | Fields |
| --- | --- |
| `loopback_stats` | once a second: `latency_ms` and its parts (`capture_device_ms`, `capture_ring_ms`, `codec_ms`, `voice_ms`, `resample_ms`, `playback_ring_ms`, `playback_device_ms`), `kbps`, `input_peak_dbfs`, `underruns`, `overruns`, `dropped` |
| `loopback_levels` | every 50 ms: `you`, the mic's 12 meter bars (0..1, lowest frequencies first, as in `call_levels`); not printed by `--loopback` |
| `loopback_failed` | `error`; the loopback stopped on its own |
| `stream_error` | `error`; a device stream reported a problem |
| `call_signal` | `type`, `payload`: a signal for the peer in the channel's shape; push it as the channel's `signal` event unchanged |
| `call_state` | `state`: `connected`, `disconnected` (may recover), or `failed` (the call session stopped with an error and can't come back; `reason`. The TUI ends the call with `audio_failed`) |
| `call_stats` | once a second: `packets_sent`, `packets_received`, `concealed` (frames of loss concealment: all but the last of a gap, at most 5 per gap), `recovered` (lost frames rebuilt from the next packet's in-band FEC, which the encoder includes, planning for 10% loss), `dropped`, `skipped_candidates`, `send_errors` (cumulative), `local_candidates` (kinds offered since the call started or its latest restart: `host`, then `srflx` and/or `relay` as they arrive; no `host` in a relay-only call), `path` (this second: `direct`, or `relay` through a TURN server, ours or the peer's; `null` if nothing was sent; inferred from what was sent, as str0m doesn't expose the chosen pair), `input_peak_dbfs`, `output_peak_dbfs` (last second), `capture_ring_ms`, `playback_ring_ms` |
| `call_levels` | every 50 ms: `you` (as sent) and `peer` (as played), 12 bars each, 0..1, lowest frequencies first: the website visualizer's numbers (`src/spectrum.rs` does what its `AnalyserNode` does), drawn as the TUI's audio meters |

**Calls.** The helper binds one UDP socket and offers it as its host
candidate, which is in the offer or answer SDP; its server-reflexive and
relay candidates follow as `ice_candidate` signals as they're gathered,
each with its `usernameFragment`. Remote
`ice_candidate`s are applied once the remote description is set (earlier
ones are buffered); end-of-candidates and browsers' mDNS `.local` host
candidates are skipped (counted in `skipped_candidates`), since the
browser's own checks still reach our host candidate. Mic audio is dropped
until `connected`. Received frames are decoded, with Opus concealment for
gaps, and played. For each `stun:` server in `ice_servers` the helper sends a STUN Binding
request from its call socket (`src/stun.rs`, messages via `stun-types`:
str0m's STUN parser requires MESSAGE-INTEGRITY, which public STUN servers
don't send), and trickles the mapped address as a `srflx` `ice_candidate`. That lets peers on other networks reach us
through most NATs. A failed UDP send (an unreachable candidate) is counted
in `send_errors`, never fatal.

For networks where that isn't enough (symmetric NATs, strict firewalls) the
helper allocates a relay on the first UDP `turn:` server (`src/relay.rs`,
over `turn-client-proto`): one allocation per call, freed when the call
stops; data goes in Send/Data indications (no channel binding). It trickles
the relayed address as a `relay` candidate, installs a permission for each
remote candidate's IP, and wraps str0m's packets from the relay candidate
for the TURN server. A relay that fails (or credentials coturn refuses) only
means no relay candidate; the call never waits on it. Refused credentials
fail at once: the crate ignores an unsigned 401 to its authenticated
Allocate and would retry for ~40 s, so the wrapper spots that 401 itself
(but not a late copy of the first, unauthenticated challenge).

For networks that block UDP altogether, `turns:` (TURN over TLS, coturn's
port 5349) is the fallback: used right away when there's no `turn:` URL,
or when the UDP allocation isn't up within 3 s (`TLS_FALLBACK_AFTER`; UDP
keeps trying, and whichever relay comes up is offered). The session opens
the TCP connection on a thread of its own (a blocking connect mustn't stall
the call), then reads and writes it without blocking; the TLS bytes go
through `Relay` like datagrams, fed to the client in 1 KiB slices
(`turn-client-rustls` hands rustls one `read_tls` per chunk, which takes at
most 4 KiB: a bigger chunk lost part of coturn's certificate flight). The
allocated address is still UDP, so peers can't tell; certificates are
checked against Mozilla's roots (`webpki-roots`). Plain TCP TURN
(`turn:…?transport=tcp`) isn't used.

Calls cancel echo (`src/echo.rs`, sonora's AEC3), so headphones are
optional: every frame about to be played is fed to the canceller, and each
mic frame is cleaned before it's muted or encoded, with the audio queued in
the rings as a delay hint (AEC3 also estimates the delay itself). Only when
both ends are real devices: a synthetic input or a `null`/`wav` output has no
sound path to cancel (and two test peers sending the same steady tone would
look like echo). Never on the loopback, which (from the terminal, with a
speaker) plays your own voice back on purpose. Measured on synthetic audio (tests): 43 dB of echo
removed after convergence, your voice through within 1 dB, and about
−3.5 dB of it kept while both people talk at once.

`src/candidates.rs` ties the two together for the call session (sans-IO):
it owns the STUN gatherer and the relay, trickles our new candidates, and
routes datagrams on the shared call socket. Incoming: a reply to our STUN
request (by transaction id), then anything from the TURN server (unwrapped
peer data is handed to str0m as arriving at the *relayed* address, so ICE
pairs it with the relay candidate), then str0m. Candidates are trickled once
our SDP is out, with `sdpMLineIndex` 0 and `sdpMid` once known: an answerer
learns its mid only later, and a relay candidate the peer never hears of
gets no TURN permission, so the peer's checks are dropped.

The helper exits when its stdin closes (the Port is closed or the TUI dies),
stopping any loopback. It never writes to stderr in Port mode except a fatal
startup error, since stderr is the user's terminal.

Contract tests: `tests/port.rs` drives the built binary over stdin/stdout,
and `tests/restart.rs` runs relay-only calls through the test TURN relay
(`examples/test_turn.rs`), cuts them and restarts ICE; both share
`tests/common` (the helper over its Port, and a `Call` that plays the
server between two helpers). `clients/tui/test/tui/media_test.exs` drives
the binary through `Tui.Media`. All use `sine`/`null`, so none needs audio
hardware.

## Dependencies

Each one must be justified here (purpose, license, whether it pulls in C);
`cargo deny check` enforces the license policy in `deny.toml`.

| Crate | Purpose | License | C? |
| --- | --- | --- | --- |
| `cpal` 0.18 | Mic and speaker I/O | Apache-2.0 | Links the OS audio APIs (CoreAudio via `objc2`; ALSA via `alsa-sys` on Linux, which needs alsa-lib headers to build) |
| `opus` 0.4 (+ `opusic-sys`) | Opus encode/decode, the codec browsers offer by default | MIT/Apache-2.0; libopus BSD-3-Clause | Yes: `opusic-sys` builds the reference libopus from bundled source and links it statically. Needs `cmake` at build time (pinned in `mise.toml`) |
| `ringbuf` 0.6 | Lock-free SPSC rings between the real-time callbacks and the worker | MIT/Apache-2.0 | No |
| `str0m` 0.26 (+ `str0m-proto`, `str0m-rust-crypto`, `is`) | WebRTC: ICE (`is`, **a patched copy in `vendor/is`**: a 4 s peer-request window instead of 15 s, so a dead path is noticed in ~4 s; `vendor/README.md`), DTLS, SRTP, RTP, SDP. Sans-IO (no threads, async, or callbacks), so the call is one plain loop we own. Built with `--no-default-features --features rust-crypto` | MIT/Apache-2.0 | **Yes, via AWS-LC** (corrected 2026-10-20): `rust-crypto` avoids OpenSSL, but `str0m-rust-crypto` turns on `dimpl`'s `rcgen` feature (DTLS certificate generation), which requires `aws-lc-rs`, so `aws-lc-sys` builds AWS-LC (C, with CMake) statically. Apache-2.0/ISC; passes `cargo deny`. Avoiding it needs an upstream change (rcgen on a RustCrypto backend) |
| `serde` 1, `serde_json` 1 | The Port's JSON messages (the TUI side already uses Jason) | MIT/Apache-2.0 | No |
| `rubato` 5 | Sample-rate conversion between a device's rate (e.g. 44.1 kHz Bluetooth) and Opus's 48 kHz; pulls in `audioadapter`, `realfft`/`rustfft`, `windowfunctions` | MIT/Apache-2.0 (deps MIT, Apache, Zlib) | No |
| `realfft` 3.5 | The audio meters' FFT (`src/spectrum.rs`); already in the tree through `rubato`, now used directly | MIT/Apache-2.0 | No |
| `sonora` 0.3 (+ `sonora-aec3`, `-agc2`, `-ns`, `-fft`, `-simd`, `-common-audio`) | Echo cancellation on calls (`src/echo.rs`): a pure-Rust port of WebRTC's audio processing, the AEC3 canceller browsers use. Only echo cancellation (and the high-pass filter it requires) is on. Pulls in `bytemuck`, `derive_more`, `tracing` | BSD-3-Clause | No |
| `turn-client-proto` 0.8 (+ `turn-types`, `stun-proto`, `stun-types`, `sans-io-time`) | TURN client (RFC 8656): allocate, refresh, permissions, Send/Data indications, long-term credentials. `stun-types` 2 is also a direct dependency: our STUN Binding requests and replies (`src/stun.rs`), so there is one STUN codec, not two. Sans-IO like str0m, so it runs inside the call loop. Pulls in `rand`, `hashbrown`, `smallvec`, `base64`, `tracing` and pure-Rust hashes for MESSAGE-INTEGRITY | MIT/Apache-2.0 | No |
| `turn-client-rustls` 0.2 (+ `rustls` 0.23, `rustls-webpki`, `untrusted`) | TURN over TLS (`turns:`), the fallback when UDP is blocked. rustls uses the AWS-LC provider only (no `ring`): AWS-LC is already built for str0m's DTLS | MIT/Apache-2.0, ISC | No new C (AWS-LC, see `str0m`) |
| `webpki-roots` 1 | Mozilla's root certificates, to check the TURN server's TLS certificate the same way on every machine | CDLA-Permissive-2.0 (a permissive data license; allowed in `deny.toml` for this) | No |
| `turn-server-proto` 0.8 (dev only) | A fake TURN server for the hermetic relay tests, and `examples/test_turn.rs`, the test relay that can cut a client's media path (ICE restart tests, browser and TUI; `just test-turn`); pulls in `pnet_packet` | MIT/Apache-2.0 | No |
| `hound` 3.5 | WAV output for `--out wav:PATH` (hardware-free checks) | Apache-2.0 | No |
| `randos_voice` (this repo, `voice/`) | The voice processors (Phase 5), shared with the browser as WASM: the call's seam runs one on every mic frame after echo cancellation, before mute, the meter and the encoder (`CallConfig::voice`, passthrough by default) | AGPL-3.0-or-later (ours) | No |

The transitive tree has duplicate versions (`thiserror` 1/2, `syn`,
`jni-sys`); cargo-deny reports them as warnings and they don't fail the check.

The 2026-11 native update retains the patched 4 s ICE window on published
`is` 0.12.0. Sonora 0.3 changes AEC arithmetic and denormal handling; synthetic
AEC tests qualify echo suppression/voice retention, while fake-audio calls
bypass AEC and do not establish physical-device quality. TURN 0.8 includes
stream framing and parser fixes. No capture, Port or channel contract changes.

The 2026-12 update rebases that same patch onto published `is` 0.12.1 for
str0m 0.26, retaining its NAT-rebinding and invalid-peer-address fixes. The
breaking color-space RTP extension change does not affect this audio-only
helper. Native checks verify actual Cargo resolution so future updates cannot
silently bypass the path patch. No call policy, capture or Port changes.

## Checks

### First native voice integration

`CallConfig::masking` optionally selects native Signalsmith through
`randos_voice_native` (`voice-native/README.md`). It is **off by default**, selected locally through the TUI voice panel or the optional
Port `masking` field. The browser uses the same styles through its production
Worker/worklet. Legacy processing and native masking cannot be stacked.
Selections are session-only and never enter participant signaling.

The worker path is capture → AEC → connection/mute gate → fixed ×.25 headroom →
native masking → meter/Opus. Gate closure immediately discards native input,
output and analysis history. Reopening discards capture-ring/resampler history
and re-primes. Capture/AEC still drain while gated; RTP silence continues during
mute/startup. Errors terminate processing through the existing call failure
path, never dry fallback. Stop discards pending speech. cpal callbacks are
unchanged. Tests use only synthetic/file audio, never the developer's speakers.

Dependency addition: `randos_voice_native` is ours (AGPL-3.0-or-later); it compiles
the pinned MIT Signalsmith Stretch/Linear headers with build-only `cc`
(MIT/Apache-2.0, already in the lockfile). Requires C++17 at build time and the
system C++ standard library at runtime (libc++ on macOS, libstdc++ on Linux).
No Emscripten, model, extra process or download at runtime. Unsafe code is
isolated in the bridge's audited `ffi.rs`; this helper still forbids it.
Release archives include both upstream MIT notices under `licenses/`.

### Automated checks

`just native-check` (part of `just precommit`): `cargo fmt --check`,
`cargo clippy --all-targets -- -D warnings`, `cargo test`, `cargo deny check`.

`just turn-check` (by hand, needs the coturn state passphrase in the
Keychain): the ignored `production_turn_*` tests against the real coturn,
with short-lived TURN REST credentials derived from the shared secret
without printing it. Coturn refuses made-up credentials; two allocations
relay data to each other; and two whole calls run relay-only (no host or
STUN candidates, like a browser's `iceTransportPolicy: "relay"`;
`call_start`'s `relay_only`), one through UDP TURN
and one through TLS TURN (`turns:` only), so ICE, DTLS and audio all go
through coturn. The hermetic tests
use a fake TURN server and can't prove that: on one machine the host pair
always wins.


Live preview changes replace Voice and codec state on the existing loopback
worker, discard capture/resampler history and reset the playback resampler.
Previously queued local playback drains normally (the worker queue is limited
by the existing 40 ms playback threshold, plus one frame/device buffers); the
new masked processor then primes, so switching can have a short silent gap.
This is local listening, with no claim of an instantaneous playback purge.
Only the device callback owns the playback ring consumer. No callback allocates
or locks. Statistics are reset only after installation; `voice_ms` reflects the
installed processor. Errors end the loopback with `loopback_failed`, without
an automatic original-voice fallback. Stop wins over pending changes.

TUI auditions add an optional integer `audition` to `loopback_start`. The helper
includes it on every event from that loopback (stats, levels and failure). The
TUI ignores events from retired generations, including a silent meter's untagged
events during an audition. Local start/update command metadata also retains the
generation for delayed replies. These identifiers never enter the participant
channel. Legacy meter/CLI requests and events remain untagged.

Preview volume is a capability-gated, session-only TUI choice (`-/+` in the
voice panel). An older helper without `preview_volume` keeps the original
monitor level and gets no volume command. Stop/close and helper errors retire
pending updates; TUI reply metadata scopes volume failures to the current
audition generation. Nothing is added to participant signaling or Config.
Volume changes never modify the masking processor, so processor benchmarks
remain applicable; amplitude/bounds and live Port tests qualify this local
monitor stage.
