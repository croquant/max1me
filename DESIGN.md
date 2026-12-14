---
name: Ink Waves
description: A retro poster for Maxime with a duotone portrait that smiles and winks.
colors:
  paper: "#fff0d6"
  ink: "#0a0d10"
  orange: "#ff5708"
  rust: "#a43200"
typography:
  name:
    fontFamily: "Archivo, sans-serif"
    fontSize: "min(6.1vw, 6rem)"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "-0.04em"
  role:
    fontFamily: "Archivo, sans-serif"
    fontSize: "1.4em"
    fontWeight: 600
    lineHeight: 1.65
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Archivo, sans-serif"
    fontSize: "clamp(1rem, 1.74vw, 1.8rem)"
    fontWeight: 450
    lineHeight: 1.4
    letterSpacing: "-0.015em"
  link:
    fontFamily: "Archivo, sans-serif"
    fontSize: "1.12em"
    fontWeight: 600
    lineHeight: 1.4
spacing:
  row-gap: "2rem"
  paragraph-gap: "1.4em"
  link-gap: "1.42em"
  icon-gap: "0.57em"
  link-padding: "0.75em 0"
components:
  name:
    textColor: "{colors.ink}"
    typography: "{typography.name}"
  details:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  inline-link:
    textColor: "{colors.ink}"
  inline-link-hover:
    textColor: "{colors.rust}"
  navigation:
    textColor: "{colors.ink}"
    typography: "{typography.link}"
  destination:
    textColor: "{colors.ink}"
    padding: "{spacing.link-padding}"
  destination-hover:
    textColor: "{colors.rust}"
  portrait:
    width: "min(42vw, 68svh, 43rem)"
    padding: "0"
---

# Design System: Ink Waves

## Overview

**Creative North Star: "Ink Waves"**

Maxime’s orange cap sets the palette for a retro poster. Halftone dots carry the orange and near-black of his duotone portrait across warm paper. The dots thin out where the name and details need room.

The whimsy comes from Maxime himself. One tilted face smiles when you approach and winks when you press it. The lettering and links stay still.

**Key Characteristics:**

- A single expressive portrait against waves of dots
- A two-line name with an orange period
- Four ruled links in a two-by-two grid

## Colors

The brightest ink belongs to the picture and the smallest mark in the headline.

### Primary

- **Cap orange** (`#ff5708`) ties the halftone waves to the cap and ends the name.
- **Rust** (`#a43200`) darkens links on hover and focus. It also marks keyboard focus and the scrollbar thumb.

### Neutral

- **Paper** (`#fff0d6`) runs to every edge and becomes the text color in a selection.
- **Ink** (`#0a0d10`) carries type, solid icons, rules and arrows. Selected text sits on ink.

**The Two Inks Rule.** Take orange and near-black from the portrait. Blend them through rust in the print and use dark ink for reading.

## Typography

Use the locally hosted variable Archivo with a sans-serif fallback. The name gets its weight from tightly spaced letters. The rest of the type stays open enough to read at a glance.

### Hierarchy

- **Name** (700) breaks after Desmet. Keep both lines close together and the period on the second line.
- **Role** (600) leads the first paragraph. Keep the employer in the same weight.
- **Body** (450) carries the location and qualifications. Keep the university link in the flow of the sentence.
- **Link** (600) pairs a short label with a solid icon. It inherits the body’s tracking.

In the stacked layout, set the name to `min(11.6vw, 3.9rem)` and the body to `clamp(1rem, 3.8vw, 1.25rem)`. The role drops to `1.18em` with a line height of `1.4`. Link labels use `clamp(1rem, 4.6vw, 1.4rem)`.

## Layout

Center the poster within 102rem and give it at least one screen of height (100svh). The left column takes 52% and lines up the name, details and links on one edge. Distribute spare height between those groups. The portrait spans all three rows on the right.

Stack at widths up to 48rem, or up to 64rem when the aspect ratio is 4:5 or taller. Center a single column up to 35rem wide with the portrait first. Fade the print behind the portrait before it reaches the text. Use a fluid gap between groups (`clamp(1.25rem, 3svh, 2rem)`) and a smaller gap between paragraphs (0.75em).

## Elevation & Depth

Keep the paper flat, with no shadows. Give each dot a fixed center on a 10px grid and a single fill. Limit the diameter to 7.6px so paper shows between even the darkest dots. Small dots are orange. As they grow, they darken through rust to near-black. The finer dots in the face keep its features distinct.

Use the same noise level for dot size and color. Combine a broad Perlin noise pattern drifting upward over 28 seconds with a finer one drifting right over 36 seconds. Pause when the print is out of view or the tab is hidden. Show a still frame for reduced motion.

**The One Face Rule.** Keep the three expressions aligned so the same face appears to react.

## Shapes

Follow the contours of the cap and chin. Leave the cutout unframed. Straight rules and square ends keep the links crisp against the round dots.

## Components

### Portrait

Use a borderless button with a 0.76 aspect ratio. Center the artwork at 138% of its width and tilt it 9 degrees. In the stacked layout the button width is `min(53vw, 26svh, 24rem)`.

Show a smile on hover or keyboard focus. Activation gives a 420ms wink followed by an 850ms smile. During the wink, ease the tilt to 4 degrees and scale to 1.025 over 280ms. With reduced motion, change only the expression.

### Inline links

Keep the employer and university underlined. Set the underline 0.12em below the text at 0.08em thick. Use rust on hover and keyboard focus. All interactive elements share a 3px rust focus outline with a 4px offset.

### Navigation

Give the four destinations equal space. The grid fills 87% of the text column on wide screens and its full width when stacked. Keep two columns in both layouts and tighten the column gap to 1.1em when stacked.

Start each link with a 2px top rule. Pair a solid ink icon (1.04em) with its label and align the arrow (0.6em) to the far edge. Point the download arrow down and the other three up and right. The whole row turns rust on hover or keyboard focus.

## Do's and Don'ts

### Do:

- **Do** keep the strongest halftone contrast around the portrait.
- **Do** preserve the two-by-two link grid on phones.
- **Do** keep the wink available with reduced motion.

### Don't:

- **Don't** use bright orange for body text or link labels.
- **Don't** add decorative motifs to explain the poster theme.
- **Don't** move the type or links when the expression changes.
