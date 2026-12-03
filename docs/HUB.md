# HuB

[Overview](../README.md) · [简体中文首页](../README.zh-CN.md) · [User guide](INTERFACE.md)

HuB turns a phone or tablet into a personal dashboard for your PC. Bring together the information you want to see and the controls you use most, then give the board its own look. Design it on Windows and use it on Android.

[Get started](#get-started) · [Widgets](#widgets) · [Editor](#design-on-windows) · [Appearance](#appearance-and-deep-customization) · [Companions](#desktop-companion) · [Examples](#example-assets) · [Sync and backups](#sync-and-offline-use)

## Make a board for your routine

| Use it as | Put on the board |
| --- | --- |
| A desk dashboard | CPU, memory, network activity, PC uptime and the current media session |
| A playback remote | PC artwork, track information, playback controls, volume and app shortcuts |
| A shortcut panel | App and folder launchers, key combinations and ordered actions with optional confirmation |
| A personal display | A clock, calendar, date countdown, focus timer, notes, photos or an animated desktop companion |

<p align="center"><img src="assets/ui/hub-showcase.gif" width="820" alt="HuB layout customization, appearance changes, monitoring, media controls and animated companions"></p>

Desktop companions support **Codex Pets V1 & V2** sprite-sheet formats, with configurable scale, animation speed, movement and reactions. V2 sheets also provide directional looks toward touches on the dashboard. See [Desktop companion](#desktop-companion) for import requirements.

## Get started

1. Pair your phone and PC, then open **HuB** on Windows and choose **New layout**.
2. Add widgets, choose their base styles, and drag or resize them on the board. Use **Layout design** to coordinate the appearance.
3. Edit **Portrait** and **Landscape** independently, then choose **Save and sync** to publish the selected layout or the full library.
4. On Android, enable **Settings → HuB** and select the layout under **Settings → HuB layouts**.

The dashboard contains only widgets. Swipe horizontally to switch pages. Double-tap the selected HuB navigation item to hide app navigation and enter full screen; Back restores navigation before leaving HuB. Status-bar visibility is controlled separately under **Settings → Display → Hide status bar** and is remembered across restarts.

With a keyboard, Page Up and Page Down switch HuB pages; Ctrl+Page Up and Ctrl+Page Down are also supported. Screen readers can access the page name, position and available paging actions.

## Widgets

Fifteen widget families provide 51 base styles. Choose a structure first, then customize its content and behavior without starting over.

![Widget library showing value, chart, ring, waveform and segmented monitor styles](assets/ui/hub-widget-library.png)

| Widget | Options |
| --- | --- |
| Monitor | CPU usage, memory usage and amount in use, system drive usage and free space, network receive/send rate, PC uptime or connection latency; values, percentage bars, rings or recent trends |
| Action button | Keyboard keys, modifier combinations, editing and navigation shortcuts, media and volume commands, desktop controls, PC shortcuts or text; tap or long-press activation and up to eight ordered steps with delays and optional confirmation |
| Clock | Time, date, date and time, or seconds; system, 12-hour or 24-hour format; weekday, date style and time zone |
| Calendar | Complete monthly grid, optional prominent current date, month navigation and return to today; Monday or Sunday start, adjacent dates, weekend highlighting and time zone; available offline; minimum 3×3 |
| Date countdown | Days or weeks until a date, elapsed days after it, annual anniversaries and optional inclusion of today; target dates from 1900 to 2199, calculated in the selected time zone; February 29 anniversaries use February 28 in non-leap years |
| Directional control | Five keys in a cross: up, left, confirm, right and down. Customize each key's name, icon, command sequence, activation and confirmation; PC input permission is required; minimum 3×3 preserves usable key targets |
| Text card | Notes, headlines, terminal-style text and checklists; task completion is saved locally on each phone |
| Media controls | The current **PC** media session, artwork, track, artist, album and timeline; transport, poster, record and editorial structures; content order, artwork proportion and tap or double-tap playback |
| Volume controls | The Windows output endpoint, absolute volume slider, mute state, optional value and mute button, and a configurable slider limit |
| System monitor | One to four PC readings in a split, matrix or list structure |
| Action group | Two to six keys, each with its own label, icon, ordered steps, tap or hold activation and confirmation |
| App launcher | One to eight shortcuts bound to entries configured on the PC; unconfigured entries stay disabled |
| PC connection | Computer name, connection type and latency, with a configurable details, switch or reconnect action |
| Focus timer | Local focus and break durations, pause, reset and optional automatic break |
| Image | Photos, illustrations and animated GIFs; fit or crop, position and zoom |
| Desktop companion | Imported animated characters, optional image backgrounds, size and animation controls, and supported reactions to dashboard touches |

### Readings and compact cards

Readings pair a primary value with useful context. Memory cards include used and usable capacity; system-drive cards include available space or used percentage. Network receive and send rates keep distinct labels and units, and uptime switches between seconds, minutes, hours and days. Composite monitors use the same readings as individual cards.

Choose precision, binary or decimal units, byte or bit network rates, optional units and high-usage highlighting. Charts can show the last 10, 30 or 60 readings with optional reference lines. Compact cards prioritize the primary number; rings can become bars when there is insufficient height. Short clocks keep the time on one line, and action labels can use two lines when room permits. Missing readings show **—**; GPU and temperature sensors are not provided.

### PC media and volume

Media controls operate the **Windows session displayed by the widget**. Select artwork, artist, album, player source and playback progress, and choose the arrangement of that information. The main text size applies to the track title. The timeline is a readout that follows the playback rate reported by Windows; cover images are validated and cached within bounded memory.

Only controls supported by the displayed session are enabled. If that session changes or rejects an operation, HuB reports the failure. If the track changes while you hold a control, lift your finger and tap again. With no active session, the card shows its status and hides playback controls; missing titles fall back to playback state.

Volume cards control the Windows output endpoint with buttons or an absolute slider and an optional mute button. Horizontal and vertical arrangements adapt to the available shape. Changing volume preserves mute state. If the output device changes during a drag, the gesture stops; adjust again for the new device. Both apps need volume-readout support for sliders; older PCs retain button controls.

### Actions and local tools

Action groups keep each key's commands independent. Configure PC shortcuts under **Preferences → PC shortcuts** before assigning Quick launch; unconfigured launcher entries remain disabled. Media-key actions require support from the active player. An offline connection card hides inactive route and latency readings while retaining its connection action.

Changing a base style preserves configured keys, shortcuts, notes and appearance overrides. Focus timers use elapsed time and continue across leaving the board or restarting the app. Timer and checklist states are independent for each saved layout on each paired PC. Checklist completion stays on that phone and is excluded from layout sync. See [Action sequences](#action-sequences) for ordered steps, confirmation and cancellation.

## Design on Windows

![PC HuB editor with a board preview and orientation-specific design controls](assets/ui/desktop-hub-editor.png)

### Add, arrange and edit

Choose **New layout** for a populated board, or **Layout actions → New blank layout** to start empty. The editor keeps the board beside the properties of the selected widget. Select **Add widget**, choose a family, then click a base style to place it. Fifteen widget families offer 51 base structures. You can also click an empty grid cell to add at that position. Existing widgets retain their positions; choose **Add to a new page** when there is insufficient space.

Select a widget on the board or in the page's widget list to edit it. **Manage widgets** lists the current orientation's widgets across pages; search by name, type or page and filter by page or family. Removing a widget affects only the current orientation and remains undoable. The component picker also supports searching base styles. Its name, base style, size, content and actions are together in the properties panel. For action groups and app launchers, select an entry to edit its label, icon and command in the same place. **Appearance and details** contains colors, typography and other visual controls; **Position and duplication** contains movement and copy controls. Changing a base style retains the widget's content, actions and custom colors.

In the grid editor, dragging a widget previews its final bounds and the positions of any neighbors that move with it. Use **Alt** with an arrow key on a focused widget to move it one cell. Undo restores all positions affected by that move.

### Preview the result

The preview updates as you edit. Its readings and media information are examples; Android uses actual PC data when connected. **Preview size** checks the board on phone and tablet proportions. **Player preview** checks a media card with artwork, without artwork, without a title or with no active media; it affects only the editor.

### Save locally or publish to phones

| Action | Result |
| --- | --- |
| **Save** · Ctrl+S | Stores PC edits locally and leaves phone dashboards unchanged |
| **Save and sync** · Ctrl+Shift+S | Saves and publishes the selected sync scope, including pending widget edits |

Choose whether to publish **Only current layout** or **Replace all layouts**. See [Sync and offline use](#sync-and-offline-use) for selective updates and offline phones.

### Undo and reuse

Use **Undo changes** and **Redo changes** to recover recent edits, including removal of widgets, pages or layouts. Ctrl+Z and Ctrl+Shift+Z work when focus is outside a text field; text fields retain their normal editing shortcuts. History stays on the PC and does not change layouts on connected phones until you choose **Save and sync**. Reloading clears edit history. **Duplicate widget** keeps its settings and actions; **Copy to new page** also works when the current page is full. **Position and duplication → Copy to page** copies the current widget to a chosen existing page without rearranging its other widgets. An unavailable or full destination leaves the document intact. The component picker shows occupied cells and selects a new page by default when the current page is full.

**Layout actions** contains rename, import, export, duplication, reload and deletion. Renaming does not change either orientation's design.

## Portrait and landscape

| Portrait · 4×8 | Landscape · 8×4 |
| --- | --- |
| <img src="assets/ui/hub-board-portrait.png" width="230" alt="Portrait HuB layout with monitoring, media and shortcuts"> | <img src="assets/ui/hub-board-landscape.png" width="640" alt="Landscape HuB layout using the same widget families in a separate arrangement"> |

*Editor previews with example data. Both orientations are configured separately.*

### Independent layouts

Portrait and landscape contain fully independent widget instances. Names, base styles, content, actions, colors, size, position and visibility can differ. Editing, moving or removing a widget affects only the selected orientation. **Manage widgets** lists widgets in that orientation. **Copy from other orientation** creates a separate copy whose future edits are independent.

Use the Portrait and Landscape preview controls without rotating the phone. Each orientation also has its own board appearance; individual widget settings take priority over board defaults.

### Grid and scaling

- Portrait uses **4 columns × 8 rows**; landscape uses **8 columns × 4 rows**. Widget sizes mean occupied columns × rows.
- Square cells share one scale across the board. A widget spanning four rows includes the intervening gaps, so its edges align with two stacked two-row widgets and the gap between them.
- Text, icons, controls, spacing and corners scale with the board. Moving a widget preserves its dimensions and content scale.
- Supported sizes depend on the widget family. Recommended choices appear first, and unsupported shapes are excluded from the size selector.

### Compact layout and paging

New pages use **Compact layout**, which removes empty row bands without stretching individual widgets. Both portrait and landscape boards fit within the available width and height without scrolling the whole dashboard. All widgets keep their shared cell scale, including text, icons and controls. The scale is based on the full grid, so moving widgets does not resize the board. Entering full screen recalculates the layout for the additional space.

On Windows, **Edit grid positions** shows the placement grid and **Preview layout** returns to the compact result. Enable **Page settings → Compact layout** on a page when you want to remove its unused row bands, review the preview, then save and sync. Swipe horizontally to switch pages on Android. Long notes and control lists can scroll inside their own widgets without moving the dashboard.

## Appearance and deep customization

Open **Layout design → Appearance preset** to choose **Clean white**, **Dark green**, **Warm ivory**, **Blue gray with shadows**, **Square black and white**, **High contrast black** or **Soft pastels**. These presets define different colors, corners, spacing, shadows and fonts, independently of the app and system theme. Selecting a preset resets the board appearance; manual edits are shown as **Custom**, with the starting preset retained. Individual widget overrides are kept. **Widget background** sets the default background of filled cards; explicit per-widget backgrounds take priority. Primary and secondary text adapt for contrast unless you set their colors explicitly. **Unify colors in this orientation** clears individual color overrides only in the selected orientation, including archived widgets. Portrait and landscape appearance settings remain independent. **Reset board appearance** restores Clean white.

| Layer | What you can customize |
| --- | --- |
| Whole board | Canvas, default widget background, accent and both text colors; spacing, corners, density and typeface |
| Widget structure | Family-specific base styles such as player arrangements, numeric cards, charts and rings |
| Widget details | Background and text overrides, border visibility, title/icon visibility, alignment and supported sizing controls |
| Information | Selected readings, units, precision, chart history, media metadata, artwork and supporting captions |
| Interaction | Supported commands, icons, tap or hold activation, confirmation and ordered action steps |

Start with an appearance preset for a consistent board. Set your board colors and use **Unify colors in this orientation** when you want every widget to share them. Add individual overrides for exceptions, such as a prominent volume control or a background-free clock. A base style changes the widget's structure; the appearance preset coordinates the board's visual treatment.

**Customize appearance** provides independent background, accent, primary and secondary text colors; card padding and corner radius; value and title sizes; typeface and font weight. Card corners inherit the board setting unless explicitly overridden for a widget. Monitor charts have height, line-width and fill controls. Media and volume controls have arrangement and button-shape controls; action icons have a size control. Blank size fields use responsive defaults. The dashboard appearance is independent of the app and system theme; reset an individual color to inherit the board's colors again.

Each widget has a **Show border** switch under **Appearance and details → Card details**. It works independently of the card background, including transparent cards, and uses the widget's accent color. Explicit border settings remain in place when changing the board style. Reset the border setting to restore the style's default. The editor's selection outline is separate from the widget border.

## Images and companion backgrounds

Add an **Image** widget to show a photo, illustration or animated GIF. A companion also supports an image behind its character. Select the image in the widget's content settings, choose **Fill and crop** or **Fit entire image**, then drag the image or adjust horizontal position, vertical position and zoom. **Reset image position** restores a centered, unzoomed crop. These settings belong to the current orientation in separate-layout mode. The PC preview and Android use the same proportional placement rules.

PNG, JPEG, WebP, BMP and GIF imports are supported. Static images are normalized to PNG with their display orientation applied; GIF files retain their animation. Static images may be up to 2.5 MB and GIF files up to 3.5 MB, with both width and height at most 1000 pixels. GIFs also have a maximum of 600 frames and a bounded total animation workload. Oversized or unreadable replacements leave the previous image intact. Android decodes images according to their displayed size and stops animation while the view is hidden.

If static-image normalization exceeds the 2.5 MB file limit, its resolution is reduced to fit; the original file is unchanged. Images are stored separately from layout JSON and transferred over the paired connection. Exported layouts include referenced images and companion backgrounds, including those in retained layouts. Treat these exports as personal files when they contain private photos.

## Desktop companion

HuB supports **Codex Pets V1 & V2 formats**. Add a **Desktop companion** widget and import a transparent PNG or WebP sprite sheet in the PC editor.

| Format | Sprite-sheet layout | Full-size dimensions | Animations |
| --- | --- | --- | --- |
| Codex Pets V1 | 8 columns × 9 rows | 1536×1872 px | Idle, right and left movement, wave, jump, failure, waiting, working and review |
| Codex Pets V2 | 8 columns × 11 rows | 1536×2288 px | All V1 states, plus sixteen clockwise look directions |

Frames use a 192×208 ratio. Proportionally smaller sheets are also supported: the width must be a multiple of 192 between 384 and 1536 pixels, with the corresponding 9- or 11-row height. Each animation must contain its required frames. Select the imported character from the local companion library to reuse it on other boards.

The editor checks required frames and saves the original PNG or WebP file without resizing or recompression. Layouts contain a content identifier instead of image data. The phone downloads each referenced image through the paired connection, verifies its contents and caches it for offline display. Each source file can be up to 20 MiB; the local asset store is bounded.

Choose a transparent companion or a card style, adjust the character size and playback speed, and configure wandering, pointer following, pixel rendering, and click reactions. The interactive PC preview supports clicking and dragging. In automatic mode, the phone follows connection and HuB operation status. Agent task events require a separate integration.

Animations pause outside the visible page. System reduced-motion settings are respected. The component currently uses imported artwork.

Imported characters are kept in the local PC companion library and can be reused across widgets. Removing a library entry preserves artwork already saved in layouts. In V2 sheets, the last two rows contain sixteen clockwise look directions, beginning upward. Local PNG and WebP sheets from other libraries use the same import flow.

With **Look at pointer** enabled, a V2 companion briefly looks toward touches anywhere on the current dashboard, including other widgets. The same behavior is available in the PC board preview. Other widget actions continue normally; dragging the companion takes priority. V1 sheets do not include directional look frames.

## Example assets

The source repository includes [four Codex Pets V2 companion sheets and an animated GIF example](https://github.com/kuiwaiwai/plumelink/tree/main/docs/assets/examples), with download links and import instructions. Use the WebP sheets in a **Desktop companion** widget; use the GIF in an **Image** widget or as a companion background. The originals retain their image quality and animation.

The examples are distributed with the source, separately from the application installers. The artwork is collected from the internet; copyright belongs to the original creators.

## Sync and offline use

The Windows app keeps local saves separate from published layouts. **Save** stores your edits on the PC. **Save and sync** also publishes layouts to paired phones, using the scope selected next to the button. Saving locally, exporting a file or closing the editor does not publish changes.

| Sync scope | Effect on phones |
| --- | --- |
| **Only current layout** | Updates the matching complete ID, or adds the selected layout if that ID is absent. Other phone layouts remain; changes to other PC layouts are not published. |
| **Replace all layouts** | Publishes the complete PC library. The phone's library for this PC becomes that list, including removal of layouts absent from it. Different IDs remain separate even when names match. |

Connected phones automatically check for published changes while HuB or layout selection is visible. To check immediately, open **Settings → HuB layouts → Sync layouts** on Android. Unsaved edits and local-only saves do not change the phone dashboard. Each phone remembers its selected layout and caches layouts separately for each PC. Disconnecting does not discard the cache; switching cached layouts also works offline.

If a phone missed a **Replace all layouts** publication, it applies that replacement when it next connects, together with later current-layout updates. Choosing **Only current layout** later does not undo an earlier full replacement. To keep phone-only layouts, import them to the PC before publishing a full replacement. Deleting a layout from the PC and saving locally does not remove its published phone copy; publish a full replacement when you want the phone list to match the PC.

### Layout names and IDs

The complete **Layout ID** identifies a layout. Its name is a label and can be changed. Two layouts with the same name and different IDs stay separate; renaming one to match another does not combine them.

The PC displays the ID below the layout selector and in **Manage layouts**. Android displays it in **HuB layouts**. Only the first four and last six characters are shown, separated by `******`, for example `abcd******123abc`. Synchronization always compares the complete ID, including the hidden characters.

| Operation | Layout ID | Result |
| --- | --- | --- |
| Create a layout | New ID | A separate layout |
| Edit or rename a layout, then save | Retained | Updates that layout; its namesakes are unaffected |
| Duplicate a layout | New ID | An independent copy, including its portrait and landscape configurations |
| Import a file or pasted configuration | New ID | A separate imported layout; the original is preserved |
| Import from Android | New ID on the PC | A separate PC layout; the source phone layout is preserved |
| Sync an existing ID | Retained | Updates its name and configuration without creating another copy |

Creating, duplicating and importing automatically choose an available name. Imports with matching names receive suffixes such as `Desk 2` and `Desk 3`. The suffix helps identify the copy; it does not determine which layout synchronization updates. Importing the same file again deliberately creates another copy. Repeating a synchronization of the same layout does not.

New layouts created in the PC editor use 128-bit cryptographically secure random IDs, with checks against existing IDs. Their generation is independent of the computer's clock. Existing IDs remain valid. Update both apps to use the extended IDs.

### Update a layout or keep a copy

To update a layout already on your phone, select its matching ID on the PC, edit it and choose **Save and sync → Only current layout**. The phone keeps its current selection if that ID still exists, and displays the updated content when that layout is selected. Renaming does not break the match.

To create a variation, duplicate or import the layout, edit the copy, then save and sync it. It appears as a separate choice on Android. Importing a backup file creates a copy rather than updating the layout from which the backup was exported.

### Import from a phone

1. Open **Layout actions → Import from Android** on the PC and choose the paired device. Keep PlumeLink open on that phone.
2. Read its layouts and select the ones to import. Referenced images and companions are transferred with integrity checks.
3. Choose **Save** to keep the imported layouts on the PC. To publish them, choose **Save and sync** with the intended scope.

Each imported layout receives a new PC ID, and matching names receive a numeric suffix. The source phone and existing PC layouts are preserved. If several layouts were imported, **Only current layout** publishes just the selected one; the others remain drafts until saved, or local-only if already saved. Use a full publication only when you want the complete phone library to match the PC.

If a transfer fails or is cancelled, the existing library remains intact. Updating both apps is required for this workflow.

### Changes and permissions

Changing a layout does not interrupt an action sequence already in progress; the phone applies received changes after the sequence finishes. Selecting a different layout cancels subsequent action steps. If a saved layout is deleted, the phone uses another available layout, or an empty board if none remain. Pages without widgets in the current orientation are skipped.

Failed downloads, invalid layout data and failed cache writes leave the previously applied phone layouts available. A current-layout update that would exceed the phone's 16-layout limit is rejected rather than removing another layout. Import any phone-only layouts you want to retain into the PC, then publish the intended complete library with **Replace all layouts**.

Saved layouts are available to paired devices with remote-control or text permission. Actual commands still check their normal permissions and primary-controller ownership. These layouts do not grant additional control permissions.

## Pages, backups and limits

Each layout supports multiple pages with individual refresh intervals. **Import layout** accepts an exported JSON file or pasted configuration. **Export layout → Save to file** saves the selected layout and its image and companion assets in a `.plumelink-hub.json` file; copying the configuration remains available. Backups include configured text, actions and any retained separate layouts. Review them before sharing. Pairing credentials and monitoring history are excluded.

The PC stores up to 16 layouts, limited to 1,024 KB in total. Each layout is limited to 256 KB, 96 pages and 256 distinct widgets. Each orientation displays at most 32 widgets per page; separate layouts can use up to 64 distinct widgets across the two orientations. Portrait and landscape copies count separately. These bounds keep rendering and editing practical on older phones.

**Layout actions → Asset storage** shows local image and companion storage and can remove unused assets. Locally saved and published layouts, the companion library, current edits and undo history are protected, and newly imported assets receive a grace period. Android keeps a bounded private image cache and can fetch missing images again from the paired PC.

## Performance and actions

### PC readings and refresh

Memory usage is physical memory in use, not committed virtual memory or installed RAM capacity. Memory cards also show used and usable capacity, so percentages and amounts can be compared directly. Binary GiB and decimal GB are distinct units. CPU sampling uses Windows performance counters, with a system-time fallback when counters are unavailable. Sampling intervals and Windows CPU accounting can produce differences from another monitor.

Network rates total active physical Ethernet, Wi-Fi and mobile broadband interfaces, excluding virtual duplicates. Virtual interfaces are used when no eligible physical interface is active, such as in a virtual machine. Changing interfaces or resetting counters starts a new rate sample. System drive usage and remaining space refer to the Windows system volume; uptime is measured since the last full Windows start.

Monitor widgets share a single request for the visible page when a field needs Windows data. A board that shows only connection latency uses the connection reading directly. Windows caches native samples for one second across clients. Refresh intervals are one, two, five or ten seconds; trends retain at most 60 readings in memory. Minute-only clocks update at minute boundaries; clocks displaying seconds update each second. Leaving HuB, entering the background or disconnecting stops polling and cancels pending reads. Failed reads back off.

### Action sequences

Action sequences run one step at a time. Steps can be reordered or duplicated in the editor. The dashboard shows execution progress and a brief completion, cancellation or failure result. Long press can be combined with confirmation. Repeated taps do not start overlapping sequences. While a sequence runs, tap its widget or the active key in an action group to stop remaining steps, including a step that is waiting to begin. Each step can wait up to one second, with five seconds of waiting in total. Leaving the dashboard, losing permission or disconnecting also cancels subsequent steps. Commands already delivered may complete. Failed or unconfirmed commands are never retried automatically.

Layouts contain settings and supported PlumeLink commands, without executable plugins, scripts or arbitrary network endpoints. HuB uses the same authenticated, certificate-verified connection as the rest of PlumeLink.
