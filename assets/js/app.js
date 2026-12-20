// If you want to use Phoenix channels, run `mix help phx.gen.channel`
// to get started and then uncomment the line below.
// import "./user_socket.js"

// You can include dependencies in two ways.
//
// The simplest option is to put them in assets/vendor and
// import them using relative paths:
//
//     import "../vendor/some-package.js"
//
// Alternatively, you can `npm install some-package --prefix assets` and import
// them using a path starting with the package name:
//
//     import "some-package"
//
// If you have dependencies that try to import CSS, esbuild will generate a separate `app.css` file.
// To load it, simply add a second `<link>` to your `root.html.heex` file.

// Include phoenix_html to handle method=PUT/DELETE in forms and buttons.
import "phoenix_html"
// Establish Phoenix Socket and LiveView configuration.
import {Socket} from "phoenix"
import {LiveSocket} from "phoenix_live_view"
import {hooks as colocatedHooks} from "phoenix-colocated/randos"
import topbar from "../vendor/topbar"
import {WebRTCAudio} from "./hooks/call_hook"
import {CallCountdown} from "./hooks/countdown_hook"
import {ConversationPreferences} from "./hooks/conversation_preferences"
import {HomeShortcuts} from "./hooks/home_shortcuts"
import {SearchActivity} from "./hooks/search_activity"
import {VoiceChoice, VoiceSettings} from "./hooks/voice_settings"
import {CopyLink, JoinLink} from "./hooks/invitation_hooks"
import {resumeTicket, setResumeTicket} from "./randos/resume"

const csrfToken = document.querySelector("meta[name='csrf-token']").getAttribute("content")
const browserLocale = navigator.languages?.[0] || navigator.language || null
const Hooks = {
  ConversationPreferences,
  HomeShortcuts,
  SearchActivity,
  VoiceChoice,
  VoiceSettings,
  CallCountdown,
  CopyLink,
  JoinLink,
  WebRTCAudio,
}

// The server hands each call's participants a resume ticket; a reconnect
// sends it back (a function, so every join reads the current one).
window.addEventListener("phx:randos:resume_ticket", event => setResumeTicket(event.detail.ticket))

const liveSocket = new LiveSocket("/live", Socket, {
  longPollFallbackMs: 2500,
  // ice_restart: this page's code restarts ICE when asked (obligation 10).
  params: () => ({
    _csrf_token: csrfToken,
    browser_locale: browserLocale,
    resume_ticket: resumeTicket(),
    ice_restart: true,
  }),
  hooks: {...colocatedHooks, ...Hooks},
})

const themeStorageKey = "randos:theme"

const preferredTheme = () => {
  const storedTheme = window.localStorage.getItem(themeStorageKey)
  if (storedTheme === "dark" || storedTheme === "light") return storedTheme

  return "dark"
}

const setTheme = theme => {
  document.documentElement.dataset.theme = theme
  window.localStorage.setItem(themeStorageKey, theme)

  for (const button of document.querySelectorAll("[data-theme-toggle]")) {
    button.setAttribute("aria-pressed", theme === "dark" ? "true" : "false")
    button.setAttribute("title", theme === "dark" ? "Switch to light mode" : "Switch to dark mode")
  }
}

setTheme(preferredTheme())
window.addEventListener("click", event => {
  const button = event.target.closest("[data-theme-toggle]")
  if (!button) return

  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"
  setTheme(nextTheme)
})

// Show progress bar on live navigation and form submits
topbar.config({barColors: {0: "#29d"}, shadowColor: "rgba(0, 0, 0, .3)"})
window.addEventListener("phx:page-loading-start", _info => topbar.show(300))
window.addEventListener("phx:page-loading-stop", _info => topbar.hide())

// connect if there are any LiveViews on the page
liveSocket.connect()

// expose liveSocket on window for web console debug logs and latency simulation:
// >> liveSocket.enableDebug()
// >> liveSocket.enableLatencySim(1000)  // enabled for duration of browser session
// >> liveSocket.disableLatencySim()
window.liveSocket = liveSocket

// The lines below enable quality of life phoenix_live_reload
// development features:
//
//     1. stream server logs to the browser console
//     2. click on elements to jump to their definitions in your code editor
//
if (process.env.NODE_ENV === "development") {
  window.addEventListener("phx:live_reload:attached", ({detail: reloader}) => {
    // Enable server log streaming to client.
    // Disable with reloader.disableServerLogs()
    reloader.enableServerLogs()

    // Open configured PLUG_EDITOR at file:line of the clicked element's HEEx component
    //
    //   * click with "c" key pressed to open at caller location
    //   * click with "d" key pressed to open at function component definition location
    let keyDown
    window.addEventListener("keydown", e => keyDown = e.key)
    window.addEventListener("keyup", e => keyDown = null)
    window.addEventListener("click", e => {
      if(keyDown === "c"){
        e.preventDefault()
        e.stopImmediatePropagation()
        reloader.openEditorAtCaller(e.target)
      } else if(keyDown === "d"){
        e.preventDefault()
        e.stopImmediatePropagation()
        reloader.openEditorAtDef(e.target)
      }
    }, true)

    window.liveReloader = reloader
  })
}
