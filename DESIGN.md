# Photobooth — Modern memories

Photobooth is for the moment friends decide to take a photo together. The first
screen gets them to a camera or an upload. Every screen gives the photograph
the most space and puts the next action within reach.

## Identity

Use Geist for display, copy, and controls. Use its weight and size to establish
hierarchy. Reserve tabular numbers for timers and dimensions. Display type
tops out at 76px. The opening headline has two lines on a wide screen and
responds to available space and text size.

| Role | Light | Dark |
| --- | --- | --- |
| Background | `#fafafc` | `#09090b` |
| Surface | `#ffffff` | `#18181b` |
| Foreground | `#18181b` | `#fafafa` |
| Secondary text | `#686873` | `#a1a1aa` |
| Border | `#e4e4e7` | `#27272a` |
| Primary action | `#7c3aed` | `#a78bfa` |
| Active surface | `#ede9fe` | `#2e2447` |

The viewfinder is charcoal in both themes. Violet signals the next action or
selected tool. Pale pink underlies selected template samples. Keep surfaces
quiet so skin tones and real composition colors stay distinct. Use a 12px
control radius, 20–28px for major surfaces, and circles or pills when they
denote a camera control or a selection. Keep focus visible and hit areas at
least 44px for essential touch controls.

## Screen composition

- **Home** pairs an immediate camera action with a loose arrangement of real
  prints. One instant portrait anchors the scene. Two smaller formats show
  the range. The prints carry the depth, against an open lilac-to-neutral
  field. An Embla collection and a short interactive sample comparison follow.
- **Capture** centers one viewfinder with the layout and slot count close at
  hand. A large circular shutter sits next to the timer and import. The
  filmstrip and visual filters are below capture controls. The layout picker
  and advanced hardware controls open on demand.
- **Editor** puts the preview at the center and the tool strip immediately
  below it. Desktop may show one resizable inspector. Mobile opens contextual
  drawers while keeping undo, redo, and export close to the preview.
- **Templates** give distinct compositions their own proportion and palette.
  The card shows name and slot count. Dimensions and print details belong in
  the template preview.
- **Gallery** keeps finished media and editable projects distinct. Limit card
  metadata and place secondary actions in menus. The viewer keeps the
  photograph larger than its controls.
- **Export** pairs a proof of the actual composition with format and size.
  Secondary image and print options open on demand. The device determines
  native sharing and available encoders.

## Interaction

The shutter contracts on press and the existing capture lifecycle controls
countdown and flash. Use a shared-position transition when moving between
capture modes, one short reveal for the sample prints, and visible state
changes for selection. Keep the static state legible under reduced motion.
Use translucent surfaces only over the viewfinder, where they keep controls
visually connected to the photo.

Use Radix semantics through the shadcn components. Retain Vaul for mobile
sheets, Embla for photo and filter rails, and dnd kit for sorting alongside
keyboard actions. Keep browser events and persistence in their existing
domain modules. Canvas resizing affects display dimensions only.

See [the recovery audit and visual references](docs/UI_REDESIGN.md).
