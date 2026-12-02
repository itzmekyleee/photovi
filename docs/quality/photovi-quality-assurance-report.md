<div align="center" style="margin-top: 40px;">

<p style="font-size: 12px; font-weight: bold; margin: 0;">COMTEQ COMPUTER AND BUSINESS COLLEGE</p>
<p style="font-size: 12px; margin: 4px 0 0;">System Testing and Quality Assurance</p>
<p style="font-size: 14px; font-weight: bold; margin: 16px 0 24px;">Laboratory Exercise #8 - Quality Tools (By Group)</p>

<h1 style="font-size: 36px; margin: 0;">PHOTOVI</h1>
<h2 style="font-size: 19px; margin: 4px 0;">Quality Assurance Report</h2>
<p style="font-size: 12px; margin: 0 0 24px;">Applying FMEA and the Ishikawa Diagram to a Browser-Based Photobooth</p>

<p style="font-size: 15px; font-weight: bold; margin: 0;">Fantastic4</p>
<p style="font-size: 12px; margin: 4px 0 20px;">Group Members</p>

<table style="margin: 0 auto; border-collapse: collapse; font-size: 12px;">
  <tr>
    <th style="padding: 6px 18px; border-bottom: 1px solid #ddd; text-align: left;">Member</th>
    <th style="padding: 6px 18px; border-bottom: 1px solid #ddd; text-align: left;">Role</th>
  </tr>
  <tr>
    <td style="padding: 6px 18px; text-align: left;"><strong>Dejan</strong></td>
    <td style="padding: 6px 18px; text-align: left;">Tester — user flow, wireframes, and interface design</td>
  </tr>
  <tr>
    <td style="padding: 6px 18px; text-align: left;"><strong>Del Prado</strong></td>
    <td style="padding: 6px 18px; text-align: left;">Tester — test cases for key features and edge cases</td>
  </tr>
  <tr>
    <td style="padding: 6px 18px; text-align: left;"><strong>Estrada</strong></td>
    <td style="padding: 6px 18px; text-align: left;">Tester — requirements and design portfolio</td>
  </tr>
  <tr>
    <td style="padding: 6px 18px; text-align: left;"><strong>Turno</strong></td>
    <td style="padding: 6px 18px; text-align: left;">Developer — all coding, technical review, and deployment</td>
  </tr>
</table>

<p style="margin-top: 20px; font-size: 12px; line-height: 1.5;">
  PHOTOVI — a browser-based photobooth<br>
  <strong>Version / date:</strong> 1.1 / 2 December 2026<br>
  <strong>Test execution date:</strong> 16 November 2026
</p>

<p style="font-size: 12px; line-height: 1.5;">
  <strong>Quality tools:</strong> Failure Mode and Effects Analysis (FMEA) and Ishikawa (cause-and-effect) diagram<br>
  <strong>Supporting mechanism:</strong> Cypress automated checks (proposed; not one of the two quality tools)
</p>

</div>

<div style="page-break-after: always;"></div>

## 1. Executive summary

PHOTOVI is a photobooth that runs entirely in the browser. The browser takes the photos, builds the strip, saves it on the device, and exports it. There is no server and no account, so most quality problems happen where the app meets the browser or the phone.

The first test execution cycle is complete. On 16 November 2026, the team ran **27 of the 28 planned cases**: **26 passed, 1 failed, and 1 was blocked**. That is a **96.3% pass rate among executed cases** and **92.9% of all planned cases**. The failure is **DEF-001** (Medium): custom theme colors in the Theme section are not saved after the page is refreshed. The blocked case is **TC-CAM-002** because the test laptop has one camera and no torch, so camera flip and torch could not be run.

The results change the quality picture. The core camera, capture, layout, export, gallery, performance, security, compatibility, accessibility, and user-acceptance paths all passed in the tested environment. The remaining risk is concentrated in **persistence** (DEF-001) and in modes the run could not cover: one-camera flip and torch, 12-shot maximum resolution, maximum-length text, and real mobile hardware. The suite is still manual, so regression risk remains high.

This report applies two tools to that problem:

| Tool | Type | What it produced |
|---|---|---|
| **FMEA** | Looks ahead at what could fail | 12 failure modes, each scored by how bad it is, how often it happens, and how hard it is to catch. The highest risk scores are regression (64), style or gallery persistence (36), strip creation (36), and camera freeze (27). The first run confirmed one row: DEF-001 maps to FM-03. |
| **Ishikawa diagram** | Explains why something went wrong | 18 possible causes across six groups: method, machine, material, measurement, people, and code. The strongest groups are **method** (manual-only regression, one blocked case) and **code** (incomplete theme persistence, hidden failures, weak separation between parts). |

**Recommendation:** fix **DEF-001** first and rerun TC-CUS-002. Then repeat TC-CAM-002 on a phone with two cameras and a torch, and add the missing 12-shot, maximum-resolution, long-text, and low-end-phone checks. Add a short Cypress check suite around the paths that passed so they stay passing. Keep FM-01 as the top risk until automation exists. Our planning target remains a risk score of **154**, about **48% lower** than the starting score of 294.

---

## 2. System and organizational context

### 2.1 The system

| Aspect | Detail | Why it matters |
|---|---|---|
| **Architecture** | One web page, one stylesheet, and several JavaScript files | No build step or framework, but also no automated test setup or clear separation between parts. |
| **Backend** | None. The app is hosted as a static site. | No server-side defects, but no server-side recovery either. |
| **Browser features used** | Camera access, canvas drawing, sound, sharing, clipboard, and browser storage | These features are optional or permission-based, and they behave differently across browsers and phones. |
| **Core flow** | Enable camera → choose capture and style → countdown and capture → build strip → edit → export, share, or save | A failure at any step can break the only user task. |
| **Users** | Young adults and student groups, usually on one shared or propped-up phone in a noisy social setting | Errors must be visible and recoverable without technical help. |
| **Quality goal** | A session ends with a correct, downloadable strip, and photos never leave the device | This is the definition of “quality” used in both tools below. |

### 2.2 The organization

| Aspect | Detail |
|---|---|
| **Team** | Fantastic4: three testers, Dejan, Del Prado, and Estrada, and one developer, Turno, who wrote all the code. |
| **Capacity** | About 12–15 hours of QA work across 12 working days (5–20 November 2026), using shared personal devices. |
| **Process** | Manual system testing completed on 16 November 2026, one user-acceptance scenario, browser developer tools, and a shared repository for documents and defects. |
| **Constraints** | One-semester deadline, no budget for paid tools, and camera, share, and clipboard flows that are hard to automate. |

This is a group report. All four members took part in the two workshops and reviewed the scores and diagrams. Turno supplied the technical details from the code; Dejan, Del Prado, and Estrada supplied the test cases and defect evidence. **Turno is the only member who writes code**; the three testers prepare the cases, run the manual checks, and log defects.

| Member | Project role |
|---|---|
| **Dejan** | Tester; user flow, wireframes, and interface design |
| **Del Prado** | Tester; test cases for key features and edge cases |
| **Estrada** | Tester; requirements and design portfolio |
| **Turno** | Developer; all coding, technical review, and deployment |

The organizational point is simple: the team cannot adopt a heavy measurement program. The tools must be **easy to explain, quick to run in a workshop, and useful on the first afternoon**. FMEA and Ishikawa meet that test. A control chart or a large metrics dashboard would not.

### 2.3 Quality baseline

Five observations shaped the tool choice and the update:

1. **The test plan is now backed by a first run.** It has 20 functional cases, 7 non-functional checks, and 1 user test. Of the 28 cases, 27 were executed, 26 passed, 1 failed, and 1 was blocked.
2. **There is still no automated test setup.** Testing is manual, and the pure helper functions are checked by hand in the browser console.
3. **Some failures are hidden.** The actual defect is a persistence failure: custom theme colors revert after reload without a clear warning. The gallery autosave also ignores errors, a failed storage connection stays failed for the rest of the session, the strip error handler shows one generic message, and share and copy return “false” when they fail.
4. **Regressions have already happened.** Recent project history includes fixes for navigation, mirrored filter thumbnails, overlapping controls, and the default camera direction.
5. **The first run covered one browser engine.** The tested environment was Brave on Linux Nobara and Windows. Real mobile hardware, Safari, Firefox, and the blocked camera modes were not covered.

---

## 3. Why these two tools

FMEA and the Ishikawa diagram are established quality tools. FMEA is used to study how a product or process might fail and to prioritize fixes [1], [4]. The Ishikawa diagram is one of the seven basic quality tools and groups possible causes into clear categories [2], [3], [5].

| Candidate tool | Fit for PHOTOVI now | Verdict |
|---|---|---|
| **FMEA** | Looks ahead at what could fail and ranks risk before and during testing. | **Selected** |
| **Ishikawa diagram** | Groups causes across code, process, environment, and people so the team can see the whole problem. | **Selected** |
| **Pareto chart** | Good for ranking defect counts, but the first run found only one defect, so the counts are still too small. | Defer |
| **Check sheet** | Useful for collecting results, and the team now has one, but it is a data-collection aid, not an analysis document. | Supporting only |
| **Histogram or scatter diagram** | Need numbers from many runs, and the project has one cycle. | Not suitable yet |
| **Control chart** | Needs a stable process with many data points; a one-semester static app does not provide that. | Not suitable |
| **Flowchart** | Already covered by the use cases and requirements; it shows flow, not risk or cause. | Redundant |

The pair works well together:

- **FMEA is proactive.** It answers: *What should we test first with a small QA budget?*
- **Ishikawa is reactive.** It answers: *Why did this defect happen, and what will stop it from happening again?*

FMEA without Ishikawa gives a ranked list with no root cause. Ishikawa without FMEA gives a rich diagram with no priority. Together they cover the before and after of a defect. The first test run makes the pair more useful: FMEA says where to look, and Ishikawa explains the one real failure.

**Cypress is not one of the two tools.** It is an automation framework that runs checks and produces evidence. Section 7 includes it because it is the most practical way to protect the 26 passing cases and lower the detection scores of the top FMEA modes.

---

## 4. Test execution results

### 4.1 Summary

The team executed the test plan on **16 November 2026**. The workbook merges two sessions: Del Prado alone for the videos, and Del Prado with Estrada for the screenshots. The environment was **Brave on Linux Nobara and Windows**. The workbook names Del Prado and Estrada as the testers for this run; Dejan is the third tester on the team.

| Measure | Count | Share |
|---|---|---|
| **Planned** | 28 | 100% |
| **Executed** | 27 | 96.4% of planned |
| **Passed** | 26 | 92.9% of planned; 96.3% of executed |
| **Failed** | 1 | 3.6% of planned; 3.7% of executed |
| **Blocked** | 1 | 3.6% of planned |

“Executed” means passed plus failed. The blocked case is counted separately and is not treated as a pass.

| Category | Cases | Passed | Failed | Blocked |
|---|---:|---:|---:|---:|
| Functional | 20 | 18 | 1 | 1 |
| Performance | 3 | 3 | 0 | 0 |
| Security | 2 | 2 | 0 | 0 |
| Compatibility | 1 | 1 | 0 | 0 |
| Accessibility | 1 | 1 | 0 | 0 |
| User Acceptance | 1 | 1 | 0 | 0 |
| **Total** | **28** | **26** | **1** | **1** |

| Priority | Cases | Passed | Failed | Blocked |
|---|---:|---:|---:|---:|
| High | 17 | 17 | 0 | 0 |
| Medium | 10 | 8 | 1 | 1 |
| Low | 1 | 1 | 0 | 0 |
| **Total** | **28** | **26** | **1** | **1** |

All 17 high-priority cases passed. The only failure and the only blocked case are both Medium priority.

### 4.2 All 28 test cases

| ID | Test case | Priority | Result | What happened |
|---|---|---|---|---|
| **TC-CAM-001** | Enable the camera and handle permission errors | High | **PASSED** | Live preview appeared; Start session enabled. |
| **TC-CAM-002** | Flip camera, mirror the preview, and use torch | Medium | **BLOCKED** | Laptop has one camera and no torch; flip and torch were not run. |
| **TC-RES-001** | Change image resolution | Medium | **PASSED** | Auto, HD, and Max stayed active; preview continued. |
| **TC-THM-001** | Change the UI theme to dark mode and back | Low | **PASSED** | Dark and light themes persisted after reload. |
| **TC-CUS-001** | Change title and subtitle | Medium | **PASSED** | Text appeared on the strip and persisted. |
| **TC-CUS-002** | Edit accent color, backdrop, and theme preset | Medium | **FAILED** | DEF-001: Theme colors reset after reload. |
| **TC-SHT-001** | Choose shot count and custom shot count | High | **PASSED** | Counts matched; a 4-shot session captured. |
| **TC-FIL-001** | Apply filters to the live camera preview | High | **PASSED** | Black-and-white filter showed live and in the capture. |
| **TC-CAP-001** | Capture a session and compose the strip | High | **PASSED** | 3-shot session captured and strip composed. |
| **TC-CAP-002** | Run the countdown | High | **PASSED** | 3–2–1 countdown and beep before each shot. |
| **TC-CAP-003** | Trigger the flash effect and shutter sound | High | **PASSED** | Flash and shutter sound fired at capture. |
| **TC-LAY-001** | Compose photos into the chosen layout and orientation | High | **PASSED** | Portrait layout, header, and date rendered cleanly. |
| **TC-VIEW-001** | View the result and a saved strip | High | **PASSED** | Result view and saved gallery strip opened. |
| **TC-VIEW-002** | Retake, move, and remove frames | High | **PASSED** | Edited frames recomposed the strip correctly. |
| **TC-VIEW-003** | Share a strip | Medium | **PASSED** | Share or fallback ran without errors. |
| **TC-VIEW-004** | Add and edit stickers | Medium | **PASSED** | Stickers were added, dragged, resized, and saved. |
| **TC-VIEW-005** | Copy a strip | Medium | **PASSED** | Strip copied and pasted accurately. |
| **TC-VIEW-006** | Make a GIF | Medium | **PASSED** | Boomerang GIF generated and downloaded. |
| **TC-DWN-001** | Download the strip as PNG or JPG | High | **PASSED** | Both files downloaded and opened correctly. |
| **TC-GAL-001** | Save, filter, reopen, and delete gallery strips | High | **PASSED** | Save, filter, reopen, and delete stayed in sync. |
| **TC-PERF-001** | Page load and camera preview start time | High | **PASSED** | Page loaded quickly; preview started in about 1 second. |
| **TC-PERF-002** | Filter switch responsiveness | High | **PASSED** | Filter changes updated without noticeable lag. |
| **TC-PERF-003** | Strip generation time | High | **PASSED** | Result strip appeared in about 1 second. |
| **TC-SEC-001** | Camera access only after explicit permission | High | **PASSED** | No camera stream before the user clicked Enable camera. |
| **TC-SEC-002** | No photo upload, no cookies, and expected local storage only | High | **PASSED** | No uploads and no cookies; storage was local. |
| **TC-COMP-001** | Browser and device smoke test | Medium | **PASSED** | Desktop and mobile-width layouts rendered cleanly. |
| **TC-ACC-001** | Labels, keyboard access, contrast, and responsiveness | Medium | **PASSED** | Keyboard access, labels, and contrast were checked. |
| **TC-UAT-001** | First-time user completes a full session | High | **PASSED** | Full first-time workflow completed. |

### 4.3 The failed case and the blocked case

**DEF-001 — custom theme colors are not saved**

| Field | Detail |
|---|---|
| **Defect ID** | DEF-001 |
| **Test case** | TC-CUS-002 |
| **Summary** | Custom theme colors are not saved after the page is refreshed |
| **Expected** | The selected preset and custom colors are applied to the strip and persist after reload |
| **Actual** | The theme reverts to the Classic preset. Only the highlight color and background color under “Your Text” persist; the custom colors in the Theme section are lost |
| **Severity / priority** | Medium / Medium |
| **Status** | Open |
| **Reproduction** | Pick a custom color in the Style tab, refresh the page, and observe that the Theme section resets |
| **Evidence** | Video and screenshot recorded in the workbook |

**TC-CAM-002 — blocked by the test device**

The test laptop has one camera and no torch. The mirror on/off behavior was captured in screenshots, but camera flip and torch were not executed. The case is **BLOCKED**, not passed. It remains unverified until it is repeated on a phone with two cameras and a torch.

**Evidence coverage**

The workbook contains **56 evidence entries**: 26 videos and 30 screenshots. Every planned test case has at least one evidence entry. The blocked case has two screenshots, and TC-SEC-002 has one screenshot.

### 4.4 What the results mean

- **The core product works in the tested environment.** All 17 high-priority cases passed, including camera permission, capture, layout, download, gallery, performance, security, and user acceptance.
- **The one real failure is persistence, not capture.** DEF-001 makes a saved strip look different after reload, but it does not stop the session or lose photos.
- **The blocked case is a coverage gap, not a pass.** Camera flip and torch are still unverified, so FM-02 stays in the risk list.
- **Several edge cases remain open.** The run did not cover 12-shot maximum resolution, maximum-length text, low-end Android hardware, Safari, Firefox, or real mobile devices. It also did not force unsupported share, clipboard, or GIF fallbacks.
- **A high pass rate does not remove regression risk.** The suite is still manual, and the only automated checks are proposed. FM-01 stays at the top of the FMEA.

---

## 5. Tool 1 — Failure Mode and Effects Analysis

### 5.1 Method and scales

FMEA looks at each failure mode and asks three questions: how bad is the effect, how often does it happen, and how hard is it to catch before release? The three scores are multiplied to get a **risk priority number (RPN)**. In this report we call it the **risk score**.

\[
\text{Risk score} = \text{how bad (S)} \times \text{how often (O)} \times \text{how hard to catch (D)}
\]

| Score | How bad (S) | How often (O) | How hard to catch (D) |
|---|---|---|---|
| 1 | Cosmetic only | Very rare | Caught immediately by an existing check or message |
| 2 | Minor inconvenience; easy workaround | Rare | Likely caught by a smoke test |
| 3 | Visible problem; workaround exists | Sometimes | Caught only by a targeted manual test |
| 4 | Major feature blocked | Likely in normal use | Unlikely to be caught before release |
| 5 | Session impossible, or privacy breach | Every time | Invisible to the current process |

**Bands:** 1–12 low, 13–24 medium, 25–49 high, 50–125 critical.

We ran a 90-minute workshop with all four members before execution. We used the test-plan risks, the project history, and Turno’s review of the camera, strip, export, and gallery code. After the 16 November run, we changed one row: **FM-03**. DEF-001 gave direct evidence, so occurrence moved from 3 to 4 and detection moved from 4 to 3. The RPN stayed at 36. The other scores were left unchanged because one manual pass on one browser engine is not enough to lower them. The 1–5 scales are our own simple scales, adapted from general FMEA practice [1], [4].

### 5.2 Failure modes and ratings

| ID | Failure mode | Effect on the user | S | O | D | Risk score |
|---|---|---|---|---|---|---|
| **FM-01** | A change breaks a working feature | Something that worked before stops working | 4 | 4 | 4 | **64 · Critical** |
| **FM-02** | Camera preview freezes after switching cameras or returning to the tab | Preview stays black or frozen; the session cannot continue | 3 | 3 | 3 | **27 · High** |
| **FM-03** | Saved style or gallery edits do not persist | Sticker, text, or custom theme edits disappear after reload | 3 | 4 | 3 | **36 · High** |
| **FM-04** | Strip creation fails with 12 shots or the highest resolution | Blank or incomplete strip; memory problem on a low-end phone | 4 | 3 | 3 | **36 · High** |
| **FM-05** | Camera permission denied or no camera | The user cannot start | 5 | 3 | 1 | **15 · Medium** |
| **FM-06** | Text style is not ready when the strip is created | Wrong font or clipped title | 2 | 2 | 4 | **16 · Medium** |
| **FM-07** | A photo or sticker fails to load | Empty cell in the exported strip | 3 | 2 | 4 | **24 · Medium** |
| **FM-08** | Share or copy is not supported | The button seems to do nothing | 2 | 4 | 2 | **16 · Medium** |
| **FM-09** | GIF export helper is blocked | GIF export stalls, then fails | 2 | 3 | 2 | **12 · Low** |
| **FM-10** | Layout overflows with 12 shots or long text | Strip is clipped or the header overlaps photos | 3 | 2 | 3 | **18 · Medium** |
| **FM-11** | Sound is blocked or the device is muted | No countdown or shutter cue in a noisy room | 2 | 3 | 2 | **12 · Low** |
| **FM-12** | External font request is blocked | Fallback text; privacy question | 3 | 2 | 3 | **18 · Medium** |

**What the first run changed**

- **FM-03** was confirmed by DEF-001. The custom Theme colors failed in normal use, so occurrence rose from 3 to 4. The manual case caught it, so detection improved from 4 to 3. The RPN is still 36.
- **FM-02** stayed at 27 because TC-CAM-002 was blocked. The mirror toggle worked, but camera flip and torch were not tested.
- **FM-04** stayed at 36 because the 12-shot, highest-resolution, low-end phone case was not covered.
- **FM-10** stayed at 18 because maximum-length text and 12-shot layouts were not covered.

**Why the top scores are high**

- **FM-01 (64):** the first run passed 26 of 27 executed cases, but it was one manual pass on one browser engine. There is still no automated regression suite.
- **FM-03 (36):** TC-CUS-002 failed. Custom colors in the Theme section were lost after reload (DEF-001).
- **FM-04 (36):** TC-RES-001 passed the resolution options and TC-CAP-001 passed a 3-shot session, but the 12-shot, highest-resolution, low-end phone case was not covered.
- **FM-02 (27):** TC-CAM-002 was blocked because the test laptop has one camera and no torch.

### 5.3 Priority actions

| ID | Current control or gap | Code change (Turno only) | Test and verification (tester) | Risk after fix |
|---|---|---|---|---|
| **FM-01** | Manual checklist; 26 of 27 executed cases passed, but no automated regression; recent UI fixes | Build a short Cypress smoke suite; separate page code from state code | Del Prado runs the suite before deployment and checks the core flow | 24 |
| **FM-02** | TC-CAM-002 blocked on a one-camera laptop; flip and torch unverified | Add an automatic restart when the preview freezes | Dejan repeats TC-CAM-002 on a phone with two cameras and a torch | 12 |
| **FM-03** | TC-CUS-002 failed: custom Theme colors reset after reload (DEF-001); autosave errors are ignored; a failed storage connection is kept | Save all custom theme colors with the style; reset the storage connection after a failure; show a retry message | Del Prado reruns TC-CUS-002 in private mode and with full storage | 16 |
| **FM-04** | Resolution and 3-shot capture passed; 12-shot maximum resolution still untested | Limit the export size; retry at a lower size | Del Prado runs the 12-shot highest-resolution test on Android | 16 |
| **FM-05** | TC-CAM-001 passed the main camera path; denied, missing, and busy alternatives still need a targeted check | Add a “Try again” button and simple browser help | Dejan checks permission denied and no-camera cases | 10 |
| **FM-06** | Title, subtitle, and normal layout passed; font timing at first draw was not directly tested | Wait for fonts before drawing the strip | Del Prado compares reference strips | 12 |
| **FM-07** | Sticker editing passed; a failed image load was not forced | Retry the image load once, then ask the user to retake the frame | Dejan forces a failed image load and checks the message | 12 |
| **FM-08** | Share and copy passed in Brave; unsupported and fallback paths were not forced | Hide or disable unsupported buttons; always offer a download fallback | Estrada checks unsupported share and copy in two browsers | 12 |
| **FM-09** | GIF passed in Brave; helper failure was not forced | Add a timeout and a clear fallback for the GIF helper | Estrada blocks the helper and checks the message | 8 |
| **FM-10** | Portrait layout and normal text passed; 12-shot and maximum-length text were not covered | Limit or reflow long titles | Del Prado checks reference strips at 2 and 12 shots in both orientations | 12 |
| **FM-11** | Countdown and shutter audio passed; muted and blocked states were not fully forced | Start audio on the first tap | Dejan tests muted and blocked sound | 8 |
| **FM-12** | Security check found no uploads or cookies; the external font request was not separately checked | Host the fonts locally or explain the request in the privacy note | Estrada checks the note and confirms no external font request | 12 |

Turno writes all the code and does not run these tests. Dejan, Del Prado, and Estrada run every test and check every fix.

The “risk after fix” scores assume the actions are completed and checked. They are planning targets, not guarantees. The first run confirms 26 of 27 executed cases pass, but it does not remove the untested modes. The projected total falls from **294 to 154**, about a **48% reduction**.

### 5.4 Risk map

![FMEA risk map for PHOTOVI](diagrams/fmea-risk-heatmap.png)

*Editable source: [`diagrams/fmea-risk-heatmap.svg`](diagrams/fmea-risk-heatmap.svg). The shade shows how bad and how often a failure is; the risk score also includes how hard it is to catch.*

What the map makes obvious:

- The top four modes account for **163 of 294 risk points (55%)**. QA effort should not be spread evenly.
- **FM-05** is severe but easy to catch. TC-CAM-001 passed the main camera path; one regression check is enough.
- **FM-08, FM-09, and FM-11** are low-impact and easy to catch. Share, copy, GIF, and audio all passed once; keep smoke checks around them.
- The actual defect, **DEF-001**, sits in the middle of the map. It is an ordinary style-persistence problem, not an exotic device failure.
- The first run moved FM-03 one cell to the right because occurrence rose from 3 to 4. Its risk score stayed 36 because detection improved.

### 5.5 What the ranking changes

1. **Fix DEF-001 first.** Rerun TC-CUS-002 and confirm that every custom Theme color survives a reload.
2. **Repeat TC-CAM-002 on the right device.** Use a phone with two cameras and a torch; do not count the blocked laptop run as a pass.
3. **Add the missing edge cases.** Cover 12-shot maximum resolution, maximum-length text, low-end Android, and unsupported share and clipboard paths.
4. **Keep FM-01 at the top.** The 26 passes are encouraging, but they do not replace an automated regression suite.
5. **Re-score after the fixes and retest.** A passing mode can drop; a new serious defect becomes a new FMEA row.

---

## 6. Tool 2 — Ishikawa (Cause-and-Effect) Diagram

### 6.1 Effect statement and method

**Effect:** *A PHOTOVI session fails, or produces a strip that is blank, clipped, or wrong, and the problem is found only after capture.*

We ran a 45-minute workshop with all four members: five minutes to agree on the effect, fifteen minutes to write possible causes silently, ten minutes to group them, and fifteen minutes to vote on the branches most likely to explain an escaped defect. The six groups are **method, machine, material, measurement, people, and code**. Code replaces “mother nature” because this is a software system. The method follows the cause-and-effect approach popularized by Kaoru Ishikawa and included in the seven basic quality tools [2], [3], [5].

After the 16 November run, we updated the method and code branches with the actual result. The effect statement did not change because the failed case still produces a strip that looks wrong after reload.

### 6.2 Diagram

![PHOTOVI Ishikawa cause-and-effect diagram](diagrams/photovi-fishbone.png)

*Editable source: [`diagrams/photovi-fishbone.svg`](diagrams/photovi-fishbone.svg). Eighteen possible causes across six branches; the complete list is in the figure.*

### 6.3 Branch findings

| Branch | Strongest causes | Evidence | Linked FMEA modes |
|---|---|---|---|
| **Method** | Manual-only regression; 27 of 28 cases run but one failed and one was blocked; no automated checks or reference images | Test execution workbook; no test harness or Cypress suite | FM-01, FM-03 |
| **Machine** | One-camera, no-torch laptop blocked TC-CAM-002; only Brave on Linux and Windows was tested; private mode and full storage were not forced | Environment note; blocked case; gallery test | FM-02, FM-03, FM-09 |
| **Material** | 12-shot maximum resolution and maximum-length text were not covered; fonts and stickers loaded in normal tests | TC-RES-001, TC-CAP-001, and TC-LAY-001 passed; edge content still open | FM-04, FM-06, FM-07, FM-10 |
| **Measurement** | One defect log with severity and priority; only one defect, so no baseline; visual quality is still judged by eye | DEF-001 is Medium and Open; one execution cycle | All, especially FM-01 detection |
| **People** | Three testers and one developer; 12–15 hours; the run was recorded by Del Prado and Estrada; shared devices; one-semester deadline | Team roles; workbook note | FM-01, FM-05 |
| **Code** | Custom Theme colors are not fully saved; only the highlight and background under “Your Text” persist; large main script; some errors are hidden | TC-CUS-002 / DEF-001; code review | FM-03, FM-04, FM-08 |

### 6.4 Five Whys on the strongest branch

**Problem:** A saved strip can look different after reload, and the user finds out only after the session is over.

1. **Why?** Custom colors chosen in the Theme section are not restored after the page is refreshed.
2. **Why?** The app saves some style values, but not every custom theme color.
3. **Why?** The saved style path covers the title, highlight, and background under “Your Text,” but not the full Theme palette.
4. **Why?** The style code is spread across a large script with no test that reloads the page and compares every color.
5. **Why?** The semester plan prioritized features and manual checks; an automated persistence test was not written.

**Root cause:** *Incomplete style persistence plus a manual-only test process that did not compare the reloaded theme until the first execution cycle.* The fix is not “test more.” It is “save every style value, then add a reload check that proves it.”

### 6.5 Countermeasures

| Countermeasure | Branch addressed | FMEA mode | How we check it |
|---|---|---|---|
| Save every custom Theme color and rerun the reload check | Code, Method | FM-03 | TC-CUS-002 passes after the fix |
| Repeat the camera flip and torch test on a two-camera phone | Machine | FM-02 | TC-CAM-002 completes |
| Add 12-shot, maximum-resolution, and long-text checks | Material, Measurement | FM-04, FM-10 | New cases pass in both orientations |
| Add a short Cypress smoke suite before deployment | Method, Code | FM-01 | Suite passes before each deployment; detection 4 → 2 |
| Show share, copy, and GIF failures and keep the download fallback | Code, Machine | FM-08, FM-09 | Forced-failure checks show a clear message |
| Keep every defect tagged with an FM ID and a branch | Measurement, Method | All | New defects are tagged in the defect log |

---

## 7. Cypress as supporting automation

### 7.1 Why it is not one of the two tools

Cypress runs checks; it does not analyze causes or rank risk. Calling it a “quality tool” alongside FMEA would confuse the deliverable. Its proper role is to **run the checks that FMEA says matter** and to **lower detection scores** by making regressions visible before release. The first manual run gives us a baseline of 26 passing cases; Cypress is still a proposal, not an implemented suite.

### 7.2 Proposed checks

| Check group | Main checks | FMEA mode | Detection change |
|---|---|---|---|
| **Startup** | App loads; camera gate shows; no uncaught errors | FM-01 | 4 → 2 |
| **Camera** | Fake camera allow, deny, and not-found; message and Start button state | FM-05, FM-02 | 3 → 2 |
| **Capture and strip** | 3-shot and 12-shot runs; result image is not empty | FM-04, FM-10 | 3 → 2 |
| **Export** | PNG and JPG download; unsupported share and copy path | FM-08 | Confirms the fallback |
| **Gallery** | Save, reload, delete; forced storage failure | FM-03 | 4 → 2 |

That is **10 main checks plus one forced-failure check**, not full coverage.

### 7.3 Limits and cost

- **What Cypress can test:** page state, a fake camera feed, image size and basic image checks, download events, browser storage behavior, and unsupported-feature fallbacks.
- **What it cannot test:** real camera focus, exposure, lighting, camera flip on a one-camera phone, torch, the native share sheet, operating-system clipboard permissions, and whether the strip actually looks good. Those remain manual and user-testing work.
- **What the first run showed:** the manual suite can catch a real persistence defect, but it cannot protect 26 passing paths from the next code change. That is exactly the gap Cypress would fill.
- **Cost:** about 2–3 hours to set up and 5–8 minutes per run. The project has no automated test setup today, so this is a proposal, not an implemented suite.
- **Decision rule:** add it only if it **replaces** part of the repeated manual smoke pass. Adding automation on top of the same manual work would make the 12–15-hour budget worse.

---

## 8. Conclusion — what we think

**The first execution cycle changes the story.** PHOTOVI is not failing broadly: 26 of 27 executed cases passed, and all 17 high-priority cases passed. The one real failure is DEF-001, a Medium persistence defect, and the one blocked case is a hardware limitation, not a pass.

**FMEA is still the best tool for this system.** The pass rate is good news, but it does not remove the top risk. Regression (64) stays first because the suite is manual, and the unverified modes (FM-02, FM-04, FM-10) still need targeted checks. FMEA keeps the team from confusing “26 passed” with “finished.”

**The Ishikawa diagram is the right partner.** The actual failure confirms the method and code branches: the app does not save every style value, and the manual process had no reload check until the first test run. A manual-only process cannot see that kind of gap, and a hidden persistence failure makes the next manual pass less effective.

**Cypress is worth adding, but only in a small way.** A 10-check smoke suite around startup, camera, capture, export, and gallery would protect the paths that already pass and lower the detection score of the top modes. It will not replace user testing, real camera/torch checks, or visual review, and it should not be presented as full coverage.

**The next step is not another document.** It is to fix DEF-001, rerun TC-CUS-002, repeat TC-CAM-002 on a phone with two cameras and a torch, add the missing 12-shot and long-text checks, and then re-score the FMEA. A **Pareto chart of real defect counts** is still premature with one open defect. It becomes useful after the next cycle, when the team has enough failures to rank.

---

## References

1. American Society for Quality (ASQ), “Failure Mode and Effects Analysis (FMEA),” *ASQ Quality Resources*. Available at: https://asq.org/quality-resources/fmea (accessed 2 December 2026).
2. American Society for Quality (ASQ), “Fishbone Diagram,” *ASQ Quality Resources*. Available at: https://asq.org/quality-resources/fishbone (accessed 2 December 2026).
3. American Society for Quality (ASQ), “Seven Basic Quality Tools,” *ASQ Quality Resources*. Available at: https://asq.org/quality-resources/seven-basic-quality-tools (accessed 2 December 2026).
4. International Electrotechnical Commission, *IEC 60812:2018 — Failure modes and effects analysis (FMEA and FMECA)*. Geneva: IEC, 2018. Available at: https://webstore.iec.ch/en/publication/26359.
5. Ishikawa, K., *Guide to Quality Control*, 2nd revised ed., Tokyo: Asian Productivity Organization, 1986.

---

## Appendix A — Evidence, assumptions, and limitations

**Evidence used**

- Test execution workbook, 16 November 2026: 28 planned cases, 27 executed, 26 passed, 1 failed, 1 blocked; 56 evidence entries (26 videos, 30 screenshots); one open defect (DEF-001).
- Project test plan: scope, risks, 28 test cases, schedule, effort estimate, and expected results.
- Requirements specification, design brief, and use case document.
- Source-code review of the camera, strip creation, export, gallery, capture, and audio parts.
- Project history: fixes for navigation, mirrored thumbnails, overlapping controls, and the default camera direction.

**Assumptions**

- Test results are as recorded on 16 November 2026; no later results were available.
- The workbook merges two sessions: Del Prado alone for videos, and Del Prado with Estrada for screenshots.
- FMEA scores are structured team judgment, not measured frequencies. One row (FM-03) was revised using DEF-001; the others were left unchanged after one manual cycle.
- Cypress is a recommendation, not an implemented dependency. The project has no automated test setup at the time of writing.
- The system has no production telemetry, so “how often” estimates come from code review, test-plan risks, and device differences.

**Limitations**

- Only one defect was found, so a Pareto chart is not yet meaningful.
- Compatibility was checked on Brave on Linux Nobara and Windows, with desktop and mobile-width layouts. Safari, Firefox, and real mobile hardware were not covered.
- TC-CAM-002 is blocked, so camera flip and torch remain unverified.
- The run did not cover 12-shot maximum resolution, maximum-length text, low-end Android, or forced unsupported share and clipboard paths.
- The sample of historical defects is small and comes from project history, not a formal defect log.
- Severity and occurrence scores can be biased by the person assigning them. The workshop format and clear scale definitions reduce this, but do not remove it.
- The report does not claim statistical validity or full test coverage.
