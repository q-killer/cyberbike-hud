# CyberBike HUD

[![Tests](https://github.com/q-killer/cyberbike-hud/actions/workflows/test.yml/badge.svg)](https://github.com/q-killer/cyberbike-hud/actions/workflows/test.yml)

A heads-up display for your phone: speed, lean, power, hazards, weather and squad position, drawn as a floating demoscene-style HUD. One HTML file, no build step, no install.

**Try it:** https://raw.githack.com/q-killer/cyberbike-hud/main/cyberbike.html

## Running it

- Open `cyberbike.html` over **https** or on **localhost**. Browsers only allow GPS, motion sensors, camera and microphone on secure pages. To run it on your own computer, run `python3 -m http.server` in this folder and open http://localhost:8000/cyberbike.html. Opening the file directly (`file://`) won't get GPS.
- Allow location when asked. On iPhone, tap the screen once so the page can ask for motion-sensor access.
- Mount the phone on the bars (or wherever you like) and press **START TRIP**.
- Everything runs in the browser. Weather, hazards and radar come from free public services (Open-Meteo, OpenStreetMap Overpass, RainViewer); radio comes from SomaFM and similar stations.

Units are US: mph, feet, °F, miles.

## Controls at a glance

| Where | What it does |
|---|---|
| Center of the HUD (tap) | Switch craft mode (feature 1) |
| Bottom bar, left to right | Craft, Day/Night/Auto, REC, Horn, Sport (sprint or split), FULL screen, AR, NV |
| Bezel labels | LOGS, RADIO, MESH, ⚙️ MORE (settings), WX (theme). The GPS label shows fix status |
| FUEL block | Tap: calibration and sport settings. Double-tap: quick refuel |
| WPT block | Tap: set a waypoint or load a GPX file. Double-tap: route to the nearest airport or peak |
| 🎙️ PTT | Hold to talk. Double-tap to lock talk on. Not connected: plays a pairing tone |
| Coordinates bar | Tap to copy your position |

## Features

Each number below matches a working code path in `cyberbike.html` (module names in brackets, for anyone reading the code).

### Modes and display

1. **Five craft modes.** Plane, UFO, Bike, Skydive and Dive. Tap the center of the HUD or the craft button to cycle. Each mode has its own sprite: a Cessna, a voxel "Sport Model" UFO, a cyclist, a skydiver and a diver. `[Avionics.toggleCraft, Graphics.draw*]`
2. **Per-mode instruments.** Each mode shows only what fits it. Bike shows power and hides altitude and fuel. Skydive shows altitude, fall rate and jump time. Dive shows depth and bottom time. `[CSS "PER-MODE INSTRUMENT MATRIX", renderHUD]`
3. **Day, night and auto themes.** The sun button (or WX on the bezel) cycles Auto, Day and Night. Auto follows whether it's day or night at your location, from the weather service. `[Avionics.cycleTheme, API.applyTheme]`
4. **Floating 2.5D parallax.** The HUD layers shift with how you hold the phone, so it looks like it floats. You can also drag and pinch the HUD to place it. `[Hardware.handleOrientation, UX]`
5. **Fullscreen and screen wake.** FULL hides the browser bars, and the screen stays on during a trip. `[UX.toggleFullscreen, wake lock]`

### Ride data

6. **Speed, heading and trip distance.** Live mph, compass heading, distance, trip time and max speed from GPS. `[Engine.processGPS]`
7. **Lean, pitch and G-force.** From the phone's motion sensors, with a G meter. `[Hardware.handleMotion]`
8. **Altitude and climb rate.** Altitude in feet and vertical speed in ft/min, smoothed. `[renderHUD]`
9. **Power, energy and VO₂ (bike mode).** Estimated watts right now, total energy for the ride in kJ, and a VO₂ estimate from your average power and weight. It accounts for speed, grade, rolling resistance and the headwind. Set your weight and cadence in Settings (⚙️ MORE). `[PowerCalc]`
10. **Headwind component.** How much of the wind is in your face or at your back, from live weather. `[PowerCalc.headwindMph]`
11. **Breadcrumb trail.** Your track is drawn behind you as you ride. `[Engine.processGPS crumbs]`
12. **GPS status and dead reckoning.** The GPS label on the bezel shows **🛰️ 3D** with a good fix. If GPS drops out, the HUD keeps estimating your position from your last speed and heading and shows **⚠ DR** until the fix comes back. `[DeadReckoning]`
13. **Fuel (plane mode).** Fuel left from tank size and burn rate, set in Settings (⚙️ MORE). Double-tap FUEL to refuel quickly. `[Avionics.openFuel, quickRefuel]`

### Navigation

14. **Waypoints.** Tap WPT to set a destination. The HUD shows distance and bearing to it. `[Avionics.openDest, setDest]`
15. **GPX route import.** Drop a `.gpx` file in the waypoint window. The route is drawn as a ribbon in perspective, and its end becomes your waypoint. `[GPX]`
16. **Route to nearest.** Double-tap WPT to head for the nearest airport or peak found nearby. `[Avionics.routeNearest]`
17. **Copy position.** Tap the coordinates bar to copy your latitude and longitude. `[coord bar]`

### Hazards and weather

18. **Hazard radar and threat cone.** Airports and peaks within about 3 miles (5 km) are pulled from OpenStreetMap and shown on the radar. Anything inside the cone ahead of you gets a spoken and on-screen alert. `[API.fetchEnvironment, HazardEngine]`
19. **Live weather.** Temperature, feels-like, humidity and wind from Open-Meteo, refreshed when you move or every 15 minutes, with a spoken summary. `[API.fetchEnvironment]`
20. **Rain radar.** RainViewer radar overlay for where you are. `[API.fetchRadar]`
21. **Speed alert.** Set a speed in Settings (⚙️ MORE). You get a vibration and a banner when you pass it. `[SportEngine.tick]`

### Sport and safety

22. **Sprint (bike mode).** The Sport button starts a 30-second sprint, with a buzz every 5 seconds, and reports your average speed at the end, with PR when you beat your best. `[SportEngine.startSprint]`
23. **Split timer (other modes).** The Sport button marks segment splits and calls out a personal best. `[SportEngine.splitSegment]`
24. **Skydive mode.** Fall rate, freefall and canopy phases, and a deploy-altitude warning (set it in Settings (⚙️ MORE), default 2,500 ft). The time label reads JUMP. Altitude comes from phone GPS, so always jump with a real altimeter. `[SportEngine, renderHUD]`
25. **Dive mode (experimental, not a dive computer).** Shows depth, bottom time, a simple no-decompression limit and ascent-rate warnings, with the time label reading BOT. Depth comes from GPS altitude, and GPS doesn't work underwater, so treat this as a demo. Never plan or run a real dive with it. Set your gas mix in Settings (⚙️ MORE). `[SportEngine, renderHUD]`
26. **Crash detection (bike mode).** A hard impact while moving, followed by you being stopped 3 seconds later, starts a 10-second SOS countdown. Tap anywhere to cancel. If you don't, the phone speaks your position and sends an SOS to your squad. A pothole at speed or a phone dropped at a light won't set it off. `[SportEngine.tick]`
27. **Trip auto-save.** The trip's distance, time and top speed are saved on the phone about once a minute and when the page closes, and the browser asks before you leave mid-trip. If a trip was cut off in the last 2 hours, the next launch shows what it was. `[TripLogger._autoSave, checkBackup]`

### Squad

28. **Squad link.** MESH pairs two phones directly (WebRTC, no server for the data). Host a room, or join with a code, or swap the connection text by hand if needed. You then see each other on the radar and get a close-proximity alert. `[Mesh]`
29. **Acoustic pairing.** Press PTT before you're connected and the phone plays a 2,750 Hz ping and listens for the other phone's, to help you pair. `[AcousticSync]`
30. **Push-to-talk voice.** Hold PTT to talk to your squad. Double-tap it to lock talking on for hands-free. `[Comms]`
31. **Squad SOS.** When a squad member's crash SOS fires, your phone shows how far away and in which direction they are, vibrates and says it out loud. `[Mesh._setupDataChannel]`
32. **Shared radio.** Broadcast the station you're playing so your squad hears the same thing. `[Radio.toggleBroadcast, Mesh.sendMusicSync]`

### Radio, horn and camera

33. **Internet radio.** Six genres (Electronic, Trance/EDM, 80s, Classical, Country, Ambient) with presets, plus your own stream URL. RADIO opens the full list. The music strip cycles genre and play/pause. `[Radio]`
34. **Horn.** Tap the horn button to sound it. Hold it to pick another: Mario, Phaser, Ahooga, Ring, Krusty, Train, Fanfare, Duck. `[Horn]`
35. **AR windshield.** AR puts the HUD over the rear camera view. `[AR.toggle]`
36. **Night vision.** NV adds a green night-vision filter to the camera view. `[AR.toggleNightVision]`
37. **Video recording.** REC records the HUD with a small front-camera picture and your microphone to a `.webm` video you can save. `[Recorder]`

### Logs

38. **Captain's log.** LOGS lists saved trips. `[TripLogger.openModal]`
39. **Trip debrief.** At the end of a trip you get a report with date, duration, distance, average and top speed, top altitude, average watts, total energy, fuel used, weather, wind and hazards passed, which you can copy. `[TripLogger.buildReport, copyReport]`

## Testing

Two automatic tests run on GitHub on every push and pull request (see the **Tests** badge at the top). Neither changes the app: it stays one HTML file with no build step. The tests only need Node.js.

```
npm install
npm test                                  # simulated ride in jsdom, about 20 seconds
npx playwright install chromium
npm run test:browser                      # same ride in real headless Chromium
```

**`npm test` (tests/smoke.jsdom.js)** loads the page with fake GPS, motion sensors, audio, camera, WebRTC and network, rides at 15 mph, and checks:

1. No script errors, and every one of the 63 buttons and tap zones runs.
2. The trip starts by itself, counts distance and records breadcrumbs (features 6, 11).
3. Only one redraw loop runs, even after the screen is resized.
4. All five craft modes switch and get their own layout (features 1, 2).
5. Skydive sees freefall at real fall rates and labels the timer JUMP (feature 24).
6. Bike power reads about 100 W at 15 mph on the flat and shows energy in kJ (feature 9).
7. A pothole at speed doesn't start a crash SOS, a crash and stop does, and a tap cancels it (feature 26).
8. A squad member's SOS shows on screen (feature 31).

**`npm run test:browser` (tests/browser.js)** runs the ride in real headless Chromium, checks there are no uncaught errors, that the HUD canvas actually draws in every mode and that all controls run, and saves a phone-sized screenshot of each mode to `test-results/`. On GitHub, open a run under **Actions** and download **screenshots** to see them.

Weather, hazards and radar are answered with canned data in both tests, and radio streams are blocked, so the tests never depend on outside services.

### Still needs a real phone

The tests can't cover these, so check them on a phone after a big change:

- Real GPS, motion sensors, camera, microphone and screen wake.
- The squad link and voice between two phones, and acoustic pairing in real noise.
- Live radio streams, and the real weather, hazard and radar services.
- AR over a real camera view, night vision, and video recording output.

## Code map

Everything is in `cyberbike.html`: CSS at the top, the HUD markup, then one script made of plain objects.

| Module | Does |
|---|---|
| `CFG`, `STATE` | Settings and all live values |
| `Engine` | GPS fixes, trip start and stop, startup |
| `Hardware` | Motion and orientation sensors (lean, G, parallax) |
| `Graphics` | The canvas HUD, drawn every frame by `renderHUD`, and the craft sprites |
| `Avionics` | Craft modes, themes, fuel, waypoints |
| `PowerCalc` | Watts, energy, VO₂ and headwind |
| `SportEngine` | Sprint, splits, speed alert, crash detection, skydive and dive |
| `HazardEngine`, `API` | Hazard alerts, weather, OpenStreetMap hazards, radar, theme |
| `DeadReckoning`, `GPX` | Position when GPS drops, GPX route import |
| `Mesh`, `AcousticSync`, `Comms` | Squad link, pairing tone, push-to-talk |
| `Radio`, `Horn` | Internet radio and horn sounds |
| `AR`, `Recorder` | Camera windshield, night vision, video recording |
| `TripLogger` | Auto-save, captain's log, trip debrief |
| `UX`, `MathUtils`, `ThemeCache`, `DOM` | Drag and pinch, fullscreen, helpers, cached elements |

## Making changes

- Keep it one file with no build step. Libraries, if any, come from a CDN.
- Make small, targeted edits rather than rewriting whole sections, so working code stays intact.
- Run `npm test` before you push, and add a check to `tests/smoke.jsdom.js` when you fix a bug, so it can't come back.
- Keep US units (mph, feet, °F, miles).

## History

This app started in the [P3dk](https://github.com/q-killer/P3dk) repository. Its commit history was carried over here with the original dates and messages.

## License

GNU Affero General Public License v3.0, the same as P3dk. See [LICENSE](LICENSE).
