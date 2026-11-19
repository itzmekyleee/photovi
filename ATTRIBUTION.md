# Photovi — Attribution and License Log

**Last updated:** 11/19/2026

This is the current record of the licenses, sources, and permissions for the
code, assets, and references used in Photovi. It supplements the attribution
sections in `docs/project-brief.md` and `docs/design-portfolio.md`.

The terms for Photovi's own code and documentation are in [LICENSE](LICENSE).
Photovi is a student project by Fantastic4 for Interactive Media Development at
COMTEQ Computer and Business College (2026–2027).

## 1. Third-party code bundled in the repository

| File | Component | Author / source | License | Used for |
|------|-----------|-----------------|---------|----------|
| `vendor/gif.js`, `vendor/gif.worker.js` | gif.js 0.2.0 | Johan Nordberg — <https://github.com/jnordberg/gif.js> | MIT | Animated boomerang GIF export |
| `vendor/confetti.browser.min.js` | canvas-confetti 1.9.3, minified by jsDelivr with Terser v5.39.0 | Kiril Vatev — <https://github.com/catdad/canvas-confetti> | ISC | Celebration/confetti effect |

The upstream copyright and permission notices are preserved in the source
files and reproduced below. No other third-party JavaScript is bundled; the
application code in `js/`, `index.html`, and `style.css` is the team's own work.

### gif.js — MIT License

Copyright (c) 2013-2018 Johan Nordberg

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

### canvas-confetti — ISC License

ISC License

Copyright (c) 2020, Kiril Vatev

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## 2. Fonts and external references

| Item | Source | License / terms | Used for |
|------|--------|-----------------|----------|
| Inter | Google Fonts — <https://fonts.google.com/specimen/Inter> | SIL Open Font License 1.1 | Body text and UI labels |
| Space Grotesk | Google Fonts — <https://fonts.google.com/specimen/Space+Grotesk> | SIL Open Font License 1.1 | Headings, buttons, countdown, wordmark |
| MDN Web Docs: MediaDevices/getUserMedia, Canvas API, Web Audio API | <https://developer.mozilla.org> | CC BY-SA 2.5 (accessed 10/05/2026) | Reference documentation only; no code or assets copied |
| Figma, draw.io, GitHub, Google Drive | Vendor sites | Figma free/education plan; draw.io Apache 2.0; standard free account terms | Design, diagrams, version control, and file sharing |
| Physical photobooth machines (malls/events), Timezone photobooth | General public knowledge / visual reference | Reference only; no assets copied | Experience and layout inspiration |

Fonts are loaded from Google Fonts at runtime. No photo or session data is
included in those requests.

## 3. Original work by Fantastic4

- PHOTOVI logo, UI icon sprite, and sticker SVGs in `assets/`
- Wireframes, concept sketches, and the primary user flow diagram in `docs/images/`
- Application code in `index.html`, `style.css`, and `js/`
- Countdown, shutter, ready, finish, and error sounds: synthesized at runtime
  in `js/audio.js` with the Web Audio API; there are no sampled audio files

## 4. Consent and AI disclosure

Consent records for the sample photo used in filter thumbnails are in
`docs/design-portfolio.md` §9.2.

Generative AI (Claude) was used as an assistant, not as the main author. The
majority of Photovi's code was written manually by the team; AI helped draft
part of the code and fix bugs, and every AI-assisted change was reviewed and
tested before being added. AI also helped organize, proofread, and polish the
wording of the documentation and the in-app notes. No generative AI was used
to create any images, illustrations, icons, audio, or video — all media assets
are original work by Fantastic4.

This same disclosure is used in the in-app About section, `README.md` links
here, and the full wording also appears in `docs/design-portfolio.md` §9.3 and
`docs/project-brief.md` §10.

## 5. Changelog

| Date | Change |
|------|--------|
| 11/19/2026 | Initial log: added bundled libraries (gif.js, canvas-confetti), fonts, original work, consent/AI pointers, and license texts; aligned README and design portfolio with the implemented app. |
