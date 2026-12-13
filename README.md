# Photovi

<div align="center">

<img src="assets/photovi_logo.svg" alt="Photovi logo" width="160" />

<a href="https://photovi-booth.vercel.app"><img src="https://img.shields.io/badge/Live%20demo-photovi--booth-6C4CF5?style=for-the-badge&amp;logo=vercel&amp;logoColor=white" alt="Live demo" /></a>
<a href="#tech-stack"><img src="https://img.shields.io/badge/Stack-HTML%20%7C%20CSS%20%7C%20JS-1572B6?style=for-the-badge&amp;logo=html5&amp;logoColor=white" alt="Tech stack" /></a>
<a href="#privacy"><img src="https://img.shields.io/badge/Privacy-local%20only-12A594?style=for-the-badge" alt="Local-only privacy" /></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/License-student%20project-14112B?style=for-the-badge" alt="License" /></a>

</div>

A client-side photobooth web app for taking multi-shot photo strips right in your browser. Snap, style, save, and export your strips as PNG/JPG or share them — everything stays local, no uploads required.

> [!NOTE]
> **Live demo:** https://photovi-booth.vercel.app — no install, no account, no uploads.

---

## Contents

- [Target Audience](#target-audience)
- [Project Objectives](#project-objectives)
- [Primary Task](#primary-task)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Hosting and Live URL](#hosting-and-live-url)
- [Usage](#usage)
- [Project Structure](#project-structure)
- [Media Assets and Credits](#media-assets-and-credits)
- [Supported Browsers and Devices](#supported-browsers-and-devices)
- [Known Limitations](#known-limitations)
- [Privacy](#privacy)
- [Team](#team)
- [License and attribution](#license-and-attribution)

---

## Target Audience

Photovi is made for young adults and student groups (roughly ages 15–25) who want a fun, shareable group photo experience during casual social gatherings — house parties, dorm hangouts, or small celebrations. It is designed primarily for a phone shared or propped up during a session, but it also works on tablets and laptops with a camera. No technical or photo-editing experience is needed: just a browser and permission to use the camera.

## Project Objectives

- Build a complete browser-based photobooth that works without installation, an account, or a backend.
- Recreate the guided photobooth experience with live filters, countdown, flash, and shutter feedback.
- Let users compose, style, save, and export multi-shot photo strips.
- Keep photos, strips, and settings on the user's device.
- Make the interface usable on phones first, with support for tablets and laptops.
- Handle missing camera, storage, sharing, and clipboard features with clear messages instead of dead ends.

## Primary Task

Capture a short series of photos with a live filter and a guided countdown, then compose them into one styled photo strip that can be saved or shared — all in a single browser session, with no install, account, or upload.

## Features

| Area | Details |
|------|---------|
| **Multi-shot photobooth** | Capture sequences with Strip, 2×2, 3×3, and Single layouts, plus a custom Strip count from 2 to 12 shots |
| **Live preview** | Real-time camera view with camera flip, mirror toggle, torch support where available, and Auto/HD/Max resolution |
| **Orientation options** | Portrait and landscape strip formats |
| **Filters** | Original, Noir, Vintage, Cool, and Flash, applied live before capture |
| **Custom styling** | Five themes, editable title and subtitle, accent color, and backdrop color |
| **Frame editing** | Retake a frame, move frames left or right, remove a frame, retake all, or start a new session |
| **Stickers** | Add stickers to individual frames, resize them, drag them, remove one, or clear all |
| **Export and share** | Download as PNG or JPG, copy to the clipboard, share natively where supported, or export a boomerang GIF |
| **Local gallery** | Completed strips are saved in IndexedDB and can be filtered, reopened, exported, or deleted |
| **Saved settings** | Style, capture setup (filter, layout, shot count, orientation, resolution, mirror), mute, UI theme, and strip counter persist in `localStorage` |
| **Sound and UI polish** | Countdown beeps, shutter sound, mute toggle, light/dark UI theme, responsive layout, and confetti |
| **Clear error handling** | Friendly messages for camera problems and filters unsupported by the browser, plus a strip-generation error with a Try again button |
| **Web app manifest** | Included manifest and icons for install metadata. Offline caching/service worker support is not implemented yet. |

## Tech Stack

| Layer | Details |
|-------|---------|
| **Vanilla HTML/CSS/JS** | No build step or framework required |
| **Browser APIs** | Camera access (`getUserMedia`), Canvas for preview/filters/composition, Web Audio for countdown and shutter sounds, Web Share for native sharing, Clipboard for copying, and IndexedDB for the gallery |
| **PWA manifest** | Web app manifest and generated PNG icons |
| **Icons and stickers** | SVG sprite system plus SVG sticker assets |
| **Local storage** | `localStorage` for settings and IndexedDB for saved strips |

## Getting Started

### Prerequisites

- A modern browser with camera access support (Chrome, Edge, Firefox, or Safari)
- A working camera and audio output
- Node.js 18 or newer (includes `npx`)
- For phone testing over the local network: Chrome with the insecure-origin flag configured as described below

> [!IMPORTANT]
> Camera access requires a secure context: **HTTPS** or `localhost`. The hosted site already uses HTTPS; local `192.168.x.x` testing needs the Chrome flag described below.

### Running Locally

1. Clone or download this repository.

2. Open a terminal in the project root and run:

   ```bash
   npx serve .
   ```

   `npx` will ask to install the `serve` package the first time. Accept it.

3. The terminal prints a **Local** and a **Network** address. For example:

   ```text
   - Local:    http://localhost:3000
   - Network:  http://192.168.1.25:3000
   ```

4. On the same computer, open the **Local** address (`http://localhost:3000`) and click **Enable camera** when the page loads.

### Running on a Phone

Chrome treats `localhost` as secure, but a plain `http://192.168.x.x` address is not. To allow camera access on a phone over your local network:

1. Run `npx serve .` on the computer and keep the terminal open.
2. Make sure the phone and the computer are on the same Wi-Fi network.
3. On the phone, open Chrome and go to:

   ```text
   chrome://flags/#unsafely-treat-insecure-origin-as-secure
   ```

4. Set the flag to **Enabled** and paste the **Network** address printed by `npx serve .` (for example, `http://192.168.1.25:3000`) into the origin field.
5. Tap **Relaunch**.
6. Open that same Network address in Chrome and allow camera access when prompted.

> This flag is only for local testing. A deployed version should be served over HTTPS. If the phone cannot reach the address, check that both devices are on the same network and that the firewall allows the `serve` port.

## Hosting and Live URL

| Item | Value |
|------|-------|
| **Live site** | https://photovi-booth.vercel.app |
| **Vercel project** | `ktdt/photovi-booth` |
| **Source repository** | https://github.com/itzmekyleee/photovi |
| **Hosting type** | Static site on Vercel — no build step, framework preset **Other**, and the repository root is the output directory. |
| **Production URL** | Use `photovi-booth.vercel.app` as the public link. The earlier `photovi-eight.vercel.app` alias was retired; `photovi-booth` is the current URL. |

The bare `photovi.vercel.app` name was already registered to another Vercel project, so it could not be used here. `photovi-booth` was chosen as the clean public name instead.

No backend or database hosting is required. Photovi runs entirely in the browser: camera access uses `getUserMedia`, settings are stored in `localStorage`, and saved strips are stored in `IndexedDB`. Vercel provides the HTTPS connection that browsers require for camera access. A service like Supabase would only be needed if the app later adds accounts, cloud sync, or shared galleries.

The GitHub repository is connected to the Vercel project, so pushes to `main` create new deployments automatically. To deploy manually from a local clone:

```bash
vercel --prod --yes
```

Run `vercel link` first if the clone is not connected to the project yet. Deployment protection is disabled so the site is publicly reachable. If a custom domain is owned later, it can be added in the Vercel dashboard or with `vercel domains add <domain>`.

## Usage

> [!TIP]
> Set up the strip first, then take the photos — this matches the booth screen and the steps shown on the About page.

1. **Enable the camera**: Open the app and click **Enable camera**, then allow access in the browser prompt.
2. **Set up the capture**: In the **Capture** tab, choose the orientation, layout, and shot count. Select a filter, resolution, and optionally flip the camera, mirror the preview, or turn on the torch.
3. **Style the strip**: In the **Style** tab, choose a theme, edit the title and subtitle, and pick the accent and backdrop colors.
4. **Capture**: Click **Start session**. A countdown, flash, and shutter sound run before each shot.
5. **Review and edit**: On the results screen, select a frame to retake, move, or remove it. You can also add stickers, retake all, or start a new session.
6. **Export**: Download the strip as PNG or JPG, copy it, share it through the browser/device share sheet, or export a GIF.
7. **Gallery**: Click **Your strips** in the top bar to view saved strips. Filter by layout or orientation, open a strip, export it, or delete it.

## Project Structure

```text
photovi/
├── assets/
│   ├── icons/              # PWA icons (PNG), UI icon sprite, app-icon source
│   ├── stickers/           # Sticker SVG assets
│   └── photovi_logo.svg
├── docs/
│   ├── images/             # Documentation images
│   ├── design-portfolio.md
│   ├── project-brief.md
│   └── srs.md
├── js/
│   ├── app.js              # Main application logic and UI wiring
│   ├── audio.js            # Web Audio countdown/shutter sounds
│   ├── camera.js           # Camera access, constraints, and canvas helpers
│   ├── capture.js          # Countdown and flash primitives
│   ├── composer.js         # Strip geometry and canvas composition
│   ├── config.js           # Filters, layouts, orientations, themes, resolutions
│   ├── gallery.js          # IndexedDB gallery storage
│   ├── share.js            # PNG/JPG export, clipboard, Web Share, GIF
│   └── stickers.js         # Sticker definitions and image handling
├── tools/
│   └── generate-icons.py   # Generates PNG icons from SVG sources
├── vendor/                 # Third-party dependencies (confetti, gif.js)
├── index.html              # Main HTML structure
├── style.css               # Styles and theming
├── manifest.webmanifest    # PWA manifest
├── test-plan.md            # Test plan and test cases
├── USE_CASE.md             # Use case documentation
└── README.md
```

## Media Assets and Credits

| Asset | Details |
|-------|---------|
| **Source SVGs** | Logos and stickers live in `assets/` as SVG files |
| **SVG Sprite** | UI icons are defined in `assets/icons/ui-icon-sprite.svg` and referenced via `<use href="...">` |
| **Generated Icons** | PWA PNG icons in `assets/icons/` are generated from SVG sources using `tools/generate-icons.py`. Run it with Python 3 (requires Chrome/Chromium headless and optionally Pillow for optimization). |

```bash
python3 tools/generate-icons.py
```

### Credits and licenses

| Asset | Credit | License or permission |
|-------|--------|-----------------------|
| **Photovi logo, UI icon sprite, and sticker SVGs** | Original work by Fantastic4 | Project terms; see [LICENSE](LICENSE) |
| **Filter thumbnail sample photo** | Juliamay Estrada | Used with permission; consent recorded in the [design portfolio §9.2](docs/design-portfolio.md#92-consent-and-release-records) |
| **Inter and Space Grotesk fonts** | Google Fonts | SIL Open Font License 1.1 |
| **gif.js** | Johan Nordberg | MIT License |
| **canvas-confetti** | Kiril Vatev | ISC License |
| **Countdown, shutter, ready, finish, and error sounds** | Synthesized at runtime by Photovi | Original work; no sampled audio files |

Full third-party notices, font terms, consent records, and the AI disclosure are in [ATTRIBUTION.md](ATTRIBUTION.md).

## Supported Browsers and Devices

Photovi is designed for current versions of **Chrome, Edge, Firefox, and Safari** that support the required browser APIs. A working camera and a secure connection (`https://` or `localhost`) are also required.

| Device | Support |
|--------|---------|
| **Smartphones** | Primary target. Works in portrait or landscape; camera flip and torch depend on the phone's hardware and browser. |
| **Tablets** | Supported for shared viewing and capture; the layout adapts to the larger screen. |
| **Laptops and desktops** | Supported with a built-in or connected webcam. |

| Requirement | Used for |
|-------------|----------|
| `getUserMedia` | Camera access |
| Canvas 2D | Preview, filters, and strip composition |
| Web Audio API | Sound effects |
| IndexedDB | Local gallery |

Optional features depend on the browser and device:

| Optional API | Used for |
|--------------|----------|
| Web Share API | Native sharing |
| Clipboard API | Image copying |
| GIF worker support | Animated GIF export |
| Torch capability | Camera track light |

When an optional feature is unavailable, the app hides the control or shows a clear message instead of crashing.

## Known Limitations

- Camera access needs a secure context (`https://` or `localhost`) and explicit browser permission.
- There is no backend, user account, cloud sync, shared gallery, or direct social-media posting. Saved strips and settings stay in the current browser profile.
- Clearing site data removes the local gallery and saved settings.
- Offline use is not available because no service worker is implemented; the web app manifest only provides install metadata.
- Camera flip needs a device with more than one camera, torch needs hardware and browser support, and native sharing, clipboard copy, and GIF export depend on API support.
- Some custom colors in the Theme section may reset after reload; the highlight and backdrop under “Your Text” do persist.
- The main test run covered Brave on Linux and Windows. Safari, Firefox, and real low-end mobile hardware still need broader coverage.
- Photovi is a student project, not a commercial photobooth or printing service.

## Privacy

Everything runs in your browser. No photos or session data are uploaded to a server.

| Data or behavior | Where it stays |
|------------------|----------------|
| Captured photos | Processed locally. |
| Completed strips | Saved locally in IndexedDB. |
| Settings | Style, mute, UI theme, and strip counter settings are saved in `localStorage`. |
| Accounts | PHOTOVI does not create accounts, require login, or use tracking cookies. |
| Cleanup | You can remove saved strips and settings by clearing this site's data in your browser. |
| Fonts | The page loads fonts from Google Fonts; no photo or session data is sent with that request. |

## Team

Photovi was built by **Fantastic4** for the Interactive Media Development course at COMTEQ Computer and Business College (2026–2027).

| Member | Responsibilities |
|--------|------------------|
| Lawrence Brian Dejan | User flow, wireframes, and interface design |
| Neoh Del Prado | Test cases for key features and edge cases |
| Juliamay Nina Estrada | SRS and design portfolio; content inventory and information structure |
| Kyle Tristan Turno | Lead developer — design, implementation, and technical direction |

## License and attribution

> [!WARNING]
> Photovi is a student project, not a commercial product.

See [LICENSE](LICENSE) for the terms that apply to the project's own code and documentation, and [ATTRIBUTION.md](ATTRIBUTION.md) for third-party libraries, fonts, sources, consent records, and AI disclosure.
