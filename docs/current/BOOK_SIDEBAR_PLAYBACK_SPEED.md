# Book sidebar playback speed

At 1366 × 768 in Edge, the old sidebar reserved 208 px. Browser TTS and Local Audio stretched to fill it. A live Preset used only 120 px for speed, with a separate picker underneath. During a switch, native sliders briefly became disabled and the opacity override also brightened unavailable buttons.

The sidebar now uses one fieldset with 10 px padding, 8 px gaps and a minimum height of 164 px. It can grow for long recipes, errors and larger text. Live presets use a full-width picker. Presets with a recorded slider use an inline picker. Pending switches make the fieldset inert while actual availability controls disabled styling. System and language buttons change color immediately.

| Browser TTS | Local Audio | Live Preset |
| --- | --- | --- |
| ![Browser](evidence/book-speed/browser.png) | ![Local](evidence/book-speed/local.png) | ![Preset](evidence/book-speed/preset.png) |

Disposable Edge profile with Journey to London, test voices and fixture MP3. In dark (live) and light (mixed) runs, Preset → Browser → Local → Preset kept all three boxes at 254 × 164 px, bottom scroll at 326 px and the Browser button at y = 198.375 px. DOM traces showed no transient slider disable during these switches. Removing and restoring voices changed availability without moving the sidebar. A keyboard edit to 1.05× survived switching away and back. Production build passed.

These checks cover desktop layout and control state. They do not qualify real audio output or physical mobile devices.
