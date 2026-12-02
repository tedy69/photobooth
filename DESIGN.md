# Photobooth Studio design

Photobooth is a small private darkroom for taking, editing, and keeping photos.
The public site feels like a photography editorial. The studio borrows the
viewfinder hierarchy of a camera and the working rhythm of a print editor.
Photographs and print layouts provide the visual character.

## Color and type

| Role | Porcelain | Midnight |
| --- | --- | --- |
| Background | `#f7f6f2` | `#0b0d0d` |
| Main surface | `#ffffff` | `#191b1b` |
| Secondary surface | `#efeee9` | `#232626` |
| Foreground | `#171717` | `#f7f6ef` |
| Muted foreground | `#62625e` | `#abada4` |
| Camera surface | `#101112` | `#090b0b` |
| Primary action | `#ddf478` | `#ddf478` |

Use app/tokens.css for surface, input, focus, danger, and success roles. Accent
is reserved for the shutter, the next action, and the selected tool. Photo
compositions use the saved document’s own colors.

Use Instrument Serif for editorial display, Geist for controls and text, and
Geist Mono for measured dimensions and camera settings. The local font packages
support offline use. Use system glyph fallback for CJK. Workspace headings are
compact, and long translated labels can wrap.

## Surfaces and spacing

Use 4, 8, 12, 16, 20, 24, 32, 40, 48, and 64px spacing. Subordinate controls
have a small radius. Grouping makes related actions easy to scan. The print,
not its backing surface, gets the visible shadow. The main viewfinder uses a
16px radius. Floating dialogs and drawers use elevation and clear inner
contrast.

On public pages, the hero pairs typography with three real exports. Template
cards use photo-filled prints with their actual proportions. The default
motion is a small response when handling a print, switching context, or
counting down. Respect reduced motion. The result is readable with all
animation disabled.

## Studio and library

The capture workspace keeps the viewfinder and shutter central. Desktop
templates and the strip preview flank the camera. The mobile view puts the
camera first, followed by the horizontal filmstrip, presets, and layout
choices. Advanced capture settings use a desktop dialog and mobile drawer.
Prefer visible feedback for camera permission, countdown, completion, and
errors.

The editor keeps project actions above a neutral canvas. The tool rail changes
the inspector while desktop panel resizing and zoom affect display dimensions
only. Mobile contextual tools open a bottom drawer and preserve the editor
document. File export groups Image, Print, Animation, and Files. The print
preview shares page and placement calculations with the PDF generator.

The library shows editable projects separately from finished media. Maintain
true thumbnail proportions. Put media actions in menus and confirm deletion.
Empty views explain whose photos are displayed and how to add one.

## Component conventions

Use the adapted shadcn components in components/ui for buttons, dialogs,
selection, menus, sliders, tabs, and resizing. Use Lucide for actionable
symbols with an accessible name and an optional tooltip. Primary actions have
an explicit verb. Use targeted CSS for viewfinder overlays, Fabric sizing,
and print geometry. Those components may set CSS variables for measured
dimensions.

Keep 44px targets for primary, navigation, and mobile controls. Use native
heading order, visible focus, and persistent inline errors for recoverable
problems. Transient success notifications describe completed work only.
Surface unsupported hardware by showing just the active controls. Never imply
an export, recording, or project persistence succeeded before it completes.
