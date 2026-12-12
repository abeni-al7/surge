---
name: Surge
description: A Kubernetes rolling update drawn as a ward's shift-handover board, with red marker for gaps, green for the safe-staffing line and blue for the suggested fields.
colors:
  ground: "#eef2ef"
  board: "#fdfefd"
  board-2: "#e5ebe7"
  rule: "#7d8a84"
  rule-2: "#c3ccc7"
  rule-3: "#e1e7e3"
  ink: "#1d2321"
  ink-2: "#47524d"
  ink-3: "#66716c"
  navy: "#17324a"
  navy-2: "#24466a"
  sign-text: "#fdfefd"
  sign-rule: "#8fb3d1"
  lit: "#d9e1dc"
  old: "#cfd8e6"
  old-edge: "#5e6f8c"
  new: "#f2e08a"
  new-edge: "#8a7520"
  red: "#c0302a"
  red-tint: "#f7dcd8"
  green: "#217346"
  blue: "#1c5cc0"
  blue-tint: "#dbe6f7"
typography:
  display:
    fontFamily: "'Atkinson Hyperlegible Next', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "clamp(1.5rem, 2.2vw, 2rem)"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  wordmark:
    fontFamily: "'Atkinson Hyperlegible Next', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 700
    lineHeight: 1
  headline:
    fontFamily: "'Atkinson Hyperlegible Next', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.3
  title:
    fontFamily: "'Atkinson Hyperlegible Next', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "'Atkinson Hyperlegible Next', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  body-sm:
    fontFamily: "'Atkinson Hyperlegible Next', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Atkinson Hyperlegible Next', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.4
  caption:
    fontFamily: "'Atkinson Hyperlegible Next', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.35
  figure:
    fontFamily: "'Atkinson Hyperlegible Mono', ui-monospace, Menlo, monospace"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.35
  code:
    fontFamily: "'Atkinson Hyperlegible Mono', ui-monospace, Menlo, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.6
  axis:
    fontFamily: "'Atkinson Hyperlegible Mono', ui-monospace, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1
rounded:
  none: "0px"
  strip: "2px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
components:
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-ink-hover:
    backgroundColor: "{colors.navy-2}"
  button-bar:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.ground}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-bar-hover:
    backgroundColor: "{colors.navy-2}"
  button-suggested:
    backgroundColor: "{colors.board}"
    textColor: "{colors.blue}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-suggested-hover:
    backgroundColor: "{colors.blue-tint}"
  button-quiet:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-quiet-hover:
    backgroundColor: "{colors.board-2}"
  input-manifest:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.none}"
    padding: "8px 12px"
  input-fact:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "2px 8px"
    height: "34px"
    width: "4.75rem"
  panel:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "16px 24px 24px"
  panel-title:
    backgroundColor: "{colors.board-2}"
    textColor: "{colors.ink}"
    typography: "{typography.headline}"
    padding: "8px 24px"
  topbar:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.ground}"
    height: "56px"
    padding: "0 24px"
  segment-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.board}"
    height: "34px"
    padding: "0 12px"
  segment-on-suggested:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.board}"
  story-tab:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "8px 12px"
  story-tab-on:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
  lit-item:
    backgroundColor: "{colors.lit}"
    textColor: "{colors.ink}"
  severity-problem:
    backgroundColor: "{colors.red}"
    textColor: "{colors.board}"
    padding: "1px 8px"
  strip-old:
    backgroundColor: "{colors.old}"
    rounded: "{rounded.strip}"
  strip-new:
    backgroundColor: "{colors.new}"
    rounded: "{rounded.strip}"
---

# Design System: Surge

## Overview

**Creative North Star: "The Ward Handover Board"**

A rolling update is a shift handover, and Surge draws it on the staffing board of a hospital ward. The old shift may leave only once the new one is on the floor; the ward must not drop below safe staffing; anyone who leaves mid-handover leaves patients mid-care. Each pod is a magnetic name strip on its own row, the outgoing shift in cool grey-blue and the incoming shift in pale yellow. The count on the floor runs across the top as a step line against a green safe-staffing line, and dry-wipe marker carries every judgement.

The surface is a pale clinical wall holding white boards in aluminium-grey hairline frames, under a navy ward sign. It is dense, flat and square: no shadows, no gradients as decoration, no rounded boxes. The only rounded shape in the system is the magnet strip itself, at 2px. Depth comes from tone (wall, board, title strip) and 1px rules. One hyperlegible typeface family does everything: the sans for words, its mono for every field, second and count, with tabular figures set globally.

The build rejects the category default it was set against: a dark Grafana-style dashboard of line charts, or a Kubernetes-blue admin console.

**Key Characteristics:**
- Pale clinical ground, white boards with 1px grey hairlines, a navy sign band with a 2px light-blue rule.
- Three dry-wipe markers with exclusive meanings: red for problems, green for the safe-staffing line and serving, blue for the suggested fields.
- Magnetic pod strips with a 2px radius and a coloured edge: grey-blue for the outgoing shift, pale yellow for the incoming.
- Selection is an ink outline and a grey board tint, never a marker colour.
- Atkinson Hyperlegible Next for words, Atkinson Hyperlegible Mono for fields, seconds and counts; tabular figures everywhere.
- Every strip length is the exact number of seconds on one shared time axis.

## Colors

A cool grey-green clinic: pale walls, white boards, aluminium hairlines and graphite ink, a navy door sign, two shift colours for the magnets, and three markers that are never used for anything but their one job.

### Primary
- **Graphite Ink** (ink): body text, the "on" state of the fields switch, the primary button, the done mark on the board, focus outlines, and every selection outline.
- **Ward Sign Navy** (navy): the sticky top band and the Deployment picker on it. Its lighter step **Sign Navy Hover** (navy-2) is the hover for bar buttons and for the ink button.

### Secondary
- **Sign Rule Blue** (sign-rule): the 2px rule under the top band, the outlines of bar buttons and the picker, the 2px top edge of the examples menu, and the tagline. Only on or against the navy band.
- **Sign Lettering** (sign-text): the wordmark glyph and picker text on navy.
- **Outgoing Shift** (old) with **Outgoing Edge** (old-edge): the old pods' serving strips, their starting outlines and the legend key.
- **Incoming Shift** (new) with **Incoming Edge** (new-edge): the new pods' serving strips, their starting outlines and the legend key.

### Tertiary
- **Red Marker** (red) with **Red Wash** (red-tint): the hatching under the safe-staffing line, hatched strip segments where a pod is sent requests it cannot answer, failure ticks on the time rail, restart crosses and kill cuts, the deadline mark, the problem verdict and its red cells, problem severity badges, red summary values, line problems, form errors and bad citations.
- **Green Marker** (green): the dashed safe-staffing line, its "needs" label, and the serving step line in your own fields.
- **Blue Marker** (blue) with **Blue Wash** (blue-tint): the suggested fields only: the "Suggested" switch when on, the serving line and incoming-strip edges under Suggested, the patch text, suggested values in the change table, and the outline button that replays the suggestion.

### Neutral
- **Clinic Wall** (ground): page ground, inactive story tabs, answers, pod row hover; also the lettering on navy and on the ink button.
- **Whiteboard** (board): panels, inputs, the verdict band, the board itself, the menu.
- **Board Margin** (board-2): panel title strips, the tab list, the patch head, the "more below" bar, quiet hover, menu hover.
- **Aluminium Rule** (rule): panel, input and board frames, table header rules, the floor baseline.
- **Light Rule** (rule-2): dividers between findings, verdict cells, major time ticks, story tab and tag outlines, the quiet button outline.
- **Faint Rule** (rule-3): table row rules, minor time ticks, and the faded draining strip.
- **Ink 2** (ink-2) and **Ink 3** (ink-3): secondary text, hints and axis labels; ink-3 for placeholders and the disabled switch.
- **Lit Board** (lit): the tint behind a selected pod row and a selected finding, and text selection. Always paired with an ink outline.

### Named Rules
**The One Marker Rule.** Red marks a problem and nothing else; green marks the safe-staffing line and pods serving and nothing else; blue marks the suggested fields and nothing else. No marker is used for emphasis, branding, links, focus or selection.

**The Lit Is Not a Marker Rule.** A followed pod or finding is shown with a 1px or 1.5px ink outline plus the lit tint, the same on the board, in the pod table and in findings. It never borrows a marker or shift colour.

**The Words Too Rule.** Every red mark travels with a word, number or shape (hatching, a cross, a cut, a dashed deadline, a severity label), so no problem is told by colour alone.

## Typography

**Display Font:** Atkinson Hyperlegible Next (with Helvetica Neue, Arial)
**Body Font:** Atkinson Hyperlegible Next
**Label/Mono Font:** Atkinson Hyperlegible Mono (with ui-monospace, Menlo)

**Character:** One family built for legibility, used plainly: bold for titles and the verdict, regular for prose, and the mono sibling for anything a person would copy into YAML or read against a clock. The body sets `font-variant-numeric: tabular-nums`, so figures align even in prose. Loaded weights are sans 400 and 700, mono 400 and 600.

### Hierarchy
- **Display** (700, clamp 1.5 to 2rem, 1.15, -0.01em): the verdict sentence only, balanced wrap; red when the verdict is a problem.
- **Wordmark** (700, 1.625rem, 1): "Surge" in the sign band.
- **Headline** (700, 1.1875rem, 1.3): panel titles in their board-margin strip.
- **Title** (700, 1rem): story tab names, finding titles, table captions; the Share/Explain tabs at 1.0625rem.
- **Body** (400, 1rem, 1.5): prose, verdict lead, fix lead, capped at 82 to 90ch. Findings text at 0.9375rem.
- **Body small** (400, 0.875rem): hints, board notes, tables, footer, menu descriptions.
- **Label** (700, 0.9375rem): fact names and field labels. Sentence case, no tracking.
- **Caption** (400, 0.8125rem, 1.35): fact hints, units, where a fact came from, story summaries, legend, verdict cell names (bold).
- **Figure** (mono 600, 1rem, 1.35): the verdict's numbers.
- **Code** (mono 400, 0.8125rem, 1.6): the manifest textarea, fact inputs, the patch; inline `.mono` runs at 0.875em.
- **Axis** (mono 11px, 400 or 600): board time labels, floor numbers, pod names (11.5px), the done, deadline and lit-second tags.

### Named Rules
**The Tabular Rule.** Every field name, second, count, pod name and YAML fragment is set in Atkinson Hyperlegible Mono so columns align and values read as copyable.

**The One Family Rule.** No second display face. Hierarchy comes from weight (400 and 700) and size, never from a decorative font, tracking or uppercase.

## Layout

A 4:8 two-column work area under a sticky 56px sign band, max width 1600px, 24px gutters and padding. The left column holds the manifest, the example note, the facts and the Deployment summary; above 1180px it is sticky and scrolls on its own, with a board-margin "more below" bar topped by a 2px ink rule. The right column holds the verdict band, the rollout board, findings, the suggestion, and Share/Explain.

Spacing walks a six-step scale (4, 8, 12, 16, 24, 32px). Panels pad 16px top and 24px sides and bottom; their title strips bleed to the panel edges. Section gaps are 24px. Fact rows are a three-column grid (name and hint, 7.5rem input with unit, 5.5rem source) divided by faint rules; summary rows are a 9.5rem term column.

The board is one SVG: a 92px label margin, a 112px floor-count band on top, a 26px time rail with failure ticks, then one 22px row per pod (12px strips, up to 30 rows, the rest in the pod table), old shift above new, all on a single time axis. Time ticks step adaptively (minor and labelled ticks chosen so labels sit at least 56px apart), minor ticks in faint rule, labelled ticks in light rule.

Below 1180px the columns collapse to one in reading order (manifest, example, verdict, the rollout, facts, findings, suggestion, summary, Share/Explain). Below 760px the sign band wraps with full-width actions and drops the tagline, panel padding drops to 12px, the verdict and story tabs stack, and the change table restacks as field, then now and suggested, then why.

## Elevation & Depth

Flat. There are no drop shadows and no decorative gradients. Depth is told by tone (clinic wall, whiteboard, board-margin strips) and by 1px rules. The `box-shadow` values in the build are all flat state rules: a 1px inset ink ring that doubles the selected story tab's border, a 3px inset ink underline on the active Share/Explain tab, and an 8px lit-tint spread that carries a lit finding's highlight into its margins. None blurs or casts. The one `repeating-linear-gradient` draws red-marker hatching in the legend key, matching the board's SVG hatch pattern; it is a drawn mark, not a surface effect.

### Named Rules
**The Board Has No Height Rule.** Nothing floats. The examples menu is a whiteboard sheet with a rule border and a sign-rule top edge, not a shadowed popover.

## Shapes

Square corners on every box, field, button, tab, badge and panel (0px). Borders are 1px hairlines; the only heavier lines are the 2px sign rule under the band, the 2px ink focus outline at 2px offset, and the 2px ink rule over the "more below" bar. On the board, every rule and tick sits on a device pixel with crisp edges. Pod strips are the one rounded form: 2px corners, like a real magnet strip, with a darker edge in their shift colour. States are drawn as shapes on the strip: starting is a dashed outline (3 2), serving is a filled strip, sent requests it cannot answer is red hatching at 45 degrees, draining is a faded faint-rule strip, a restart is a red cross, a kill is a red vertical cut. The safe-staffing line is green dashed (6 3); the deadline is a red dashed mark (4 3); done is a solid ink mark.

## Components

### Buttons
Square, flat and plain-spoken; may carry a 16px line icon before the label.
- **Shape:** square (0px), 40px tall, 16px side padding, bold.
- **Primary (ink):** ink fill, clinic-wall text. Hover to sign navy hover.
- **Bar:** on the navy band, a sign-rule outline with clinic-wall text; hover fills sign navy hover.
- **Suggestion (line):** blue outline and blue text, hover blue wash. Only for actions about the suggested fields.
- **Quiet:** light-rule outline, hover board margin.
- **Text button:** underlined bold text, 3px offset, for "Show on the board".
- **Focus / Disabled:** 2px ink outline at 2px offset; disabled at 55% opacity.

### Fields switch
Your fields / Suggested: a rule-framed pair of 34px bold buttons on the whiteboard; the on state fills ink, or blue when Suggested is on. Disabled shows ink-3 text.

### Story tabs
Good release / Bad release: two side-by-side cards with a light-rule border on clinic wall, a bold name over a mono-figured caption summary. The selected tab is whiteboard with a 2px ink border (1px border plus inset ring). Hover darkens the border to rule.

### Panels
- **Corner Style:** square.
- **Background:** whiteboard with a 1px aluminium rule border.
- **Title strip:** board-margin band bled to the panel edges with a rule under it, headline type, an optional mono count or control beside it.
- **Internal Padding:** 16px top, 24px sides and bottom (12px on narrow screens).

### Inputs / Fields
- **Style:** whiteboard, 1px rule border, square, 40px minimum. The manifest textarea is mono 0.8125rem/1.6, 260px tall, no wrapping, tab size 2. Fact inputs are 4.75rem, 34px, right-aligned, with a caption unit and a source word (italic "assumed"; bold "typed" or "annotation").
- **Focus:** 2px ink outline.
- **Error:** a red-ruled red-wash box listing each line problem with its line number in red mono.

### Navigation
The navy sign band: wordmark with a small two-strip glyph, the tagline in sign-rule blue, and the Deployment picker, Examples, Share and Explain on the right as bar controls. Examples opens a whiteboard menu with a sign-rule top edge. Share and Explain are a two-tab panel whose active tab is whiteboard with a 3px ink underline.

### Verdict band
A rule-framed band split 5:7: the verdict sentence in display type with a lead in ink-2 on the left; a 2x2 grid of bold caption names over mono figures on the right, divided by light rules. Only cells reporting a problem turn red.

### Findings
A numbered list (F1, F2 in mono) worst first, divided by light rules. Each head has a square severity badge, ink-2 outline by default, red fill with whiteboard text for problems. Fields appear as small square mono tags with a light-rule border; "Fix" lines carry inline code. A lit finding takes the lit tint and a 1px ink outline at 8px offset.

### Tables
Dense at 0.875rem: bold headers over a rule, rows divided by faint rules, numbers right-aligned. The pod table scrolls inside 360px; pod names are underlined mono buttons; a lit row takes the lit tint with a 1px inset ink outline. The change table shows suggested values in blue mono.

### Patch
A rule-framed block: a board-margin head with the kubectl command in mono, then the patch in blue mono at 0.8125rem/1.55, followed by a board-margin checklist.

### The Board (signature)
The floor count is a 2px green step line (blue under Suggested) against the dashed green safe-staffing line, every second under it hatched in red marker over red wash, and a red tick on the time rail for every second with failing requests. Below, one magnetic strip per pod on its own row, old shift above new, each spanning creation to gone with its states drawn as shapes (see Shapes). Under Suggested the incoming strips take a 1.5px blue edge. A done mark is a solid ink line; a deadline mark is a dashed red line. A followed second is an ink line with an ink tag in whiteboard mono; a followed pod gets a 1.5px ink outline around its row, and hovering a row tints it clinic wall. A legend of the five strip states sits under the board, each key a 26 by 11px strip with a 2px radius.

## Do's and Don'ts

### Do:
- **Do** keep red for problems, green for the safe-staffing line and serving, and blue for the suggested fields, and nothing else (The One Marker Rule).
- **Do** show selection as an ink outline with the lit tint (#d9e1dc), identically on the board, in the pod table and in findings.
- **Do** set every field, second, count and pod name in Atkinson Hyperlegible Mono with tabular figures.
- **Do** draw every strip to the exact seconds on one shared time axis, with rules and ticks on whole device pixels.
- **Do** separate with 1px rules (rule, rule-2, rule-3) and tone, never with shadows.
- **Do** pair every red mark with a word, number or shape, including hatching for refused requests.

### Don't:
- **Don't** round corners on boxes, fields, buttons, tabs or badges; only magnet strips and their legend keys take the 2px radius.
- **Don't** add drop shadows, glows or decorative gradients; depth is tone and rules.
- **Don't** use a marker colour or a shift colour for selection, links, focus or emphasis.
- **Don't** use sign-rule blue or navy off the sign band, except the sign-rule top edge of the menu it opens.
- **Don't** introduce a second typeface, uppercase labels or letter-spaced labels.
- **Don't** colour pods by anything but their shift; state lives in the strip's shape and the markers.
