# Credits & Third-Party Assets

This project is created strictly for non-commercial academic coursework (**AIE1101**, The Chinese University of Hong Kong, Shenzhen). Below is the complete attribution list for all external libraries, map data, models, fonts, and audio assets used in the application.

## Open-Source Libraries

| Package | Version | License | Purpose | Link |
| --- | --- | --- | --- | --- |
| `three` | `0.169.0` | MIT | 3D WebGL rendering engine | https://threejs.org |
| `@pixiv/three-vrm` | `^3.5.5` | MIT | VRM 1.0 character loader & animation | https://github.com/pixiv/three-vrm |
| `vite` | `5.4.11` | MIT | Development server & production bundler | https://vite.dev |

## Map & Campus Data

| File | Source | License | Notes |
| --- | --- | --- | --- |
| `data/campus-osm.json` | OpenStreetMap contributors | ODbL 1.0 | Extracted CUHKSZ campus building footprints, road network, and terrain layout |

## 3D Models & Visual Assets

| Asset | Source | License | Notes |
| --- | --- | --- | --- |
| `public/models/characters/deepseek-reset.vrm` | Bilibili `@hihihihi202` (via `dsh-plugin-whale-mate@0.6.3`) | Attribution, Non-Commercial, Share/Modify Permitted | Animated VRM 1.0 classmate (`Whale-chan`) seated in Room 01 |
| `public/models/player/player-dragon*.glb`, `public/models/characters/*.glb`, `public/models/chaser/principal.glb` | Project coursework assets / procedural meshes | Academic coursework use | Player character, Room 01 classmates, teacher, and campus security chaser |
| `public/models/billboards/nailong.png` | Moegirl Commons | CC BY-NC-SA 4.0 | Retained backup reference sprite (active classmates use 3D models) |
| `public/models/billboards/naiwa.png` | `Orliss/nailong` | MIT (code) / Non-commercial fan character attribution | Retained backup reference sprite (active classmates use 3D models) |
| `public/textures/plaque-walk-phone.jpg` | Generated / styled campus plaque texture | Project asset | Used on the Teaching Building B walkway reminder plaque |
| Landmarks, Mirror Pool Kayak, Bicycles, Vending Machines, Room 01 & Room 03 Props | Procedural Three.js geometry (`src/campus/`, `src/world/`, `src/systems/`) | Project original code | Built procedurally in Three.js |

## Audio

| Asset | Source / Purpose | Notes |
| --- | --- | --- |
| `src/audio/audio.js` & `src/systems/ambience.js` | Original WebAudio synthesizer | Procedural UI sounds, bicycle bell, footsteps, sirens, and fallback radio loops |
| `public/audio/radio/blonded-pink-white.mp3` | Frank Ocean - *Pink + White* | Bundled locally for offline academic demo playback (`FM 97.8 blonded CUHKSZ`); non-commercial coursework use only |
| `public/audio/radio/nujabes-luvsic3.mp3` | Nujabes - *Luv(sic.) Part 3* | Bundled locally for offline academic demo playback (`FM 88.2 8AM Jazz Hop`); non-commercial coursework use only |
| `public/audio/radio/vice-midnight-city.mp3` | M83 - *Midnight City* | Bundled locally for offline academic demo playback (`FM 104.5 Longgang Vice`); non-commercial coursework use only |

## Fonts

- **Press Start 2P** (`public/fonts/pressstart2p.woff2`): Designed by CodeMan38, licensed under **SIL Open Font License 1.1** (used for pixel smartphone UI labels).
- Main HUD and Chinese campus signage use standard system sans-serif fonts (`Helvetica Neue`, `Arial`, `Microsoft YaHei`, `PingFang SC`).
