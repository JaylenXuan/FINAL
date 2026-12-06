# CUHKSZ Campus Sandbox (AIE1101 Final Project)

An interactive 3D campus sandbox built with **Three.js** and **Vite**, combining a real OpenStreetMap-based recreation of **The Chinese University of Hong Kong, Shenzhen (CUHKSZ)** Lower Campus with explorable indoor classrooms, campus mini-games, GTA-inspired security chases, Campus FM radio, and a graduation postcard camera.

---

## Highlights & Interactive Features

- **Real CUHKSZ Campus Layout**: Built from OpenStreetMap campus footprints (`data/campus-osm.json`) with handcrafted Lower Campus landmarks including **Teaching Building B** (`教学楼B`), **Million Avenue** (`百万大道`) with the **2026 I♥CUHKSZ** installation, **University Library** (`大学图书馆`), **Mirror Pool & Royal Purple-Gold Kayak** (`镜面水池与紫金皮划艇`), and the **Student Centre Club Zone** (`学生中心社团区`).
- **Seamless Indoor Teaching Building B**: Walk into Teaching Building B's corridor to visit two fully interactive rooms:
  - **Room 01 (Classroom)**: Cinematic wake-up blink sequence, interactive 3-choice roll-call quiz (with pass/fail branches), and 3 animated front-row classmates (`Whale-chan` VRM 1.0 model, plus custom 3D `Nailong` and `Naiwa` models) you can chat with.
  - **Room 03 (Club Activity Room)**: Custom club lounge featuring an interactive **Final Exam Fortune Draw** (`期末运势抽签筒`) and **Vinyl Jukebox** (`社团黑胶点歌台`).
  - Rooms `02, 04, 05, 06, 07, 08` are intentionally closed corridor doors with contextual campus status messages.
- **Campus Survival Checklist (`0/4`) & Check-In Postcard Camera**:
  - Live top-right checklist tracks 4 campus milestones.
  - Snap photos (`E` at check-in markers or `P` anywhere outdoors) across **4 iconic campus spots**: (1) Walk-Without-Phone Plaque, (2) 2026 I♥CUHKSZ Sign, (3) University Library 45-Degree Entrance, and (4) Mirror Pool & Purple-Gold Kayak.
  - Completing all `4/4` spots automatically opens an exportable **2x2 CUHKSZ 2026 Graduation Postcard PNG** (also accessible anytime via `G`).
- **Campus Life Sandbox & Security Chase System**:
  - **Shared Bicycles & Vending Machines**: Mount purple campus bikes (`E`), ring the bell (`B`), and grab energy drinks from vending machines for a 12-second unlimited sprint boost.
  - **Campus FM Radio (`M`)**: Tap `M` to cycle between `RADIO OFF` and 3 bundled local MP3 stations (`FM 97.8 blonded CUHKSZ`, `FM 88.2 8AM Jazz Hop`, `FM 104.5 Longgang Vice`); hold `M` for a GTA-style radial radio wheel. Automatically falls back to synthesized WebAudio if MP3s are unavailable.
  - **Escalating 1-3 Star Wanted System**: Walking outdoors while using your smartphone (`Tab`), stepping on restricted lawns, or entering the pool triggers campus security. Foot guards spawn ahead of you and chase faster than walking speed (outrunnable by sprinting indoors to escape); bike chases deploy patrol-bike guards (including a flanking 2nd guard at 3 stars). Getting caught triggers a dramatic 2.5-second `BUSTED` freeze and opens an interactive **Lower Campus Respawn Map** (`1-5` anchors).

---

## Environment & Prerequisites

- **Node.js**: `v18.0.0` or higher (LTS `v18` / `v20` / `v22`, or `v24`; tested on Node `v24.21.0` and npm `v11.19.0`).
- **Web Browser**: Modern desktop browser with **WebGL2** and hardware acceleration enabled (Google Chrome or Microsoft Edge recommended; Firefox and Safari also supported).
- **100% Offline Capable at Runtime**: All 3D models (`.glb`, `.vrm`), campus JSON data, textures, fonts, and Campus FM `.mp3` tracks are included locally in this repository. No API keys, external servers, or database setup are required after `npm install`.

---

## Installation & Quick Start

1. Extract the submission ZIP and open a terminal inside the source code root folder (the folder containing `package.json`).
2. Install dependencies:

```bash
npm install
```

3. Run the application (choose either option):

### Option A: Development Server (Recommended)

```bash
npm run dev
```

Open **`http://127.0.0.1:5181`** in your browser.

### Option B: Production Build & Local Preview

```bash
npm run build
npm run preview
```

Open **`http://127.0.0.1:4181`** in your browser.

> Note: `npm run build` automatically copies `data/*.json` into `dist/data/` via the custom Vite plugin in `vite.config.js`, so `npm run preview` serves the complete application identically to dev mode.

---

## Automated Verification Scripts

You can run the built-in data and gameplay checks without opening a browser:

```bash
npm run validate                    # Validate world anchors, doors, and dialogue references
node scripts/test-bits.mjs          # Headless unit tests for quiz, phone chase, stars, and escape (11 tests)
node scripts/check-outdoor-core.mjs # Verify outdoor landmark geometry and layout bounds
```

---

## Controls

| Key / Input | Action |
| --- | --- |
| `W` `A` `S` `D` or Arrow Keys | Move character / steer bicycle (camera-relative) |
| Mouse Drag | Orbit camera (3rd-person outdoor with wall pull-in; 3rd-person indoor follow) |
| `Shift` | Sprint (uses stamina bar with cooldown; unlimited for 12s after energy drink) |
| `Space` | Jump |
| `E` | Context interact: enter/exit Teaching Building B & Rooms 01/03, mount bicycle, use vending machine, talk to classmates, interact in Room 03, take check-in photo |
| `Q` | Dismount bicycle (while riding) |
| `B` | Ring bicycle bell (while riding) |
| `Tab` | Open / close pixel campus smartphone (includes quick-teleport menu; triggers phone-walk rule outdoors) |
| `M` (Tap / Hold) | Tap to cycle Campus FM radio stations; hold to open radial radio wheel |
| `P` | Open free-camera photo mode (outdoors) |
| `G` | Open / close Campus Postcard Gallery & PNG export |
| `H` | Toggle Clean HUD mode (hides overlays for unobstructed views) |
| `1` - `5` | Quick-teleport to the 5 campus anchors (also selects anchor on the Respawn Map) |
| `Arrow Up` / `Arrow Down` + `Enter` | Navigate and confirm location on the Respawn Map (or click an anchor twice with mouse) |
| `F` | Quick demo trigger for active zone event (roll-call quiz in Room 01, or security chase outdoors) |
| `R` | Reset position to Teaching Building B entrance and clear wanted stars |

### Quick-Teleport Anchors (`1` - `5`)

| Key | Anchor ID | Location |
| --- | --- | --- |
| `1` | `a_teach_entrance` | Teaching Building B Entrance (`教学楼B 门口`) |
| `2` | `a_mirror_pool` | Mirror Pool & Purple-Gold Kayak (`镜面水池与紫金皮划艇`) |
| `3` | `a_library` | University Library (`大学图书馆`) |
| `4` | `a_classroom` | Classroom 01 (`01 班教室`) |
| `5` | `a_student_centre` | Student Centre Club Zone (`学生中心社团区`) |

---

## Recommended Walkthrough (5 Minutes)

1. **Spawn & Check-In Photos (1-3)**: You spawn outside Teaching Building B (`1`). Turn to the wooden *"Don't look at your phone while walking"* plaque and press `E` for Photo `1/4`. Mount a nearby purple shared bicycle (`E`), ring the bell (`B`), and ride toward the **2026 I♥CUHKSZ** sign for Photo `2/4`. Press `3` to visit the **University Library** entrance and snap Photo `3/4`.
2. **Classroom & Club Lounge**: Press `1` and press `E` to enter Teaching Building B. Walk down the corridor into **Room 01** (`E`): experience the wake-up blink and answer the roll-call quiz (the correct option is `#3`: *"Parents, stop micromanaging..."*, or try an incorrect option to preview the `WRONG` respawn map). Chat with all 3 classmates (`E`), then visit **Room 03** to draw your exam fortune (`E`) or spin the vinyl jukebox (`E`).
3. **Energy Boost, Phone Chase & Escape**: Exit Teaching Building B, grab an energy drink from the vending machine (`E`), then walk outdoors with your phone open (`Tab`, or press `F`) to alert campus security. Sprint back through the Teaching Building B doors (`E`) to escape.
4. **Bike Chase, Campus FM & BUSTED**: Step back outside, hop on a bike (`E`), press `M` to turn on Campus FM, and trigger a wanted chase to see patrol-bike security intercept you with a 2.5-second `BUSTED` slow-motion freeze.
5. **Mirror Pool Reveal & Graduation Postcard**: On the zoomed Lower Campus Respawn Map, select slot **`2` (Mirror Pool & Purple-Gold Kayak)**. Snap Photo `4/4` by the pool to automatically unlock and export the full **2x2 CUHKSZ 2026 Graduation Postcard**. Press `H` for a clean HUD view.

---

## Troubleshooting

- **Port `5181` already in use**: `vite.config.js` enables `strictPort: true` so the dev server fails loudly rather than silently hopping ports. Either close the process using port `5181`, use `npm run build && npm run preview` (port `4181`), or run:
  ```bash
  npx vite --host 127.0.0.1 --port 5182
  ```
- **No sound at startup**: Modern browsers block audio until the first user interaction. Click inside the 3D canvas or press any movement key; Campus FM starts at `RADIO OFF` by default so press `M` to play music.
- **Blank canvas or low FPS**: Confirm your browser has **WebGL2** and **Hardware Acceleration** enabled in browser settings.

---

## Project Structure

```text
data/                  Campus OSM geometry (campus-osm.json), classroom specs (world.json),
                       gameplay triggers (bits.json), landmarks, and dialogue lines (lines.json)
public/
  audio/radio/         3 bundled local MP3 radio tracks + station documentation
  fonts/               Press Start 2P pixel font for smartphone UI
  models/              Player dragon (.glb), Whale-chan classmate (.vrm), classmates & teacher (.glb),
                       and campus security chaser assets
  textures/            Custom plaque texture
src/
  main.js              Application bootstrap, world integration, input routing, and main loop
  core/                Fixed-step loop, 5-state finite state machine, event bus, and cinematic director
  campus/              OSM campus builder, outdoor landmarks (Mirror Pool, Library, Million Avenue,
                       Student Centre, Flag Corridor), player controller, camera, and particle FX
  world/               Indoor corridor/classroom builder, furniture, props, and interactive dressing
  npc/                 Campus security chaser AI (foot + patrol bike), classmates, and wandering NPCs
  systems/             Bicycle physics, Campus FM radio, check-in camera, postcard PNG generator,
                       vending machine buff, ambient soundscape, and GTA-style feedback effects
  bits/                Event state machine (roll-call quiz, phone-walk chase, wanted stars, escape)
  ui/                  HUD overlays, SVG minimap & Lower Campus respawn selector, smartphone UI,
                       campus survival checklist, and blackout transitions
  audio/               Procedural WebAudio sound effects and fallback synthesizer
scripts/               Validation, headless unit tests (test-bits.mjs), and offline bundle builder
```

---

## Credits & Licensing

All open-source libraries, map data, 3D models, fonts, and audio assets are documented in [CREDITS.md](./CREDITS.md). This project is developed strictly for non-commercial academic coursework (CUHKSZ AIE1101).
