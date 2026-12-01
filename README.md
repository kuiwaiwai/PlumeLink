<p align="center"><img src="docs/assets/logo.png" width="80" alt="PlumeLink"></p>

# PlumeLink

English · [简体中文](README.zh-CN.md)

**Your PC within reach. Your dashboard, your way.**

Turn an Android phone into a remote and a personal dashboard for your Windows PC. Use the touchpad, control playback, watch PC readings in **HuB**, launch apps, transfer files or use the phone as a microphone. Connect over your local network or a USB data cable, without an account.

[Download](https://github.com/kuiwaiwai/plumelink/releases) · [Get started](#installation) · [HuB guide](docs/HUB.md) · [User guide](docs/INTERFACE.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)

## What makes PlumeLink useful

| Feature | What you get |
| --- | --- |
| **HuB: build your own dashboard** | Combine PC monitoring, media controls, shortcuts, clocks, images and an animated companion on a phone or tablet. |
| **Customize structure, content and appearance** | Start with 15 widget families and 51 base styles, then adjust their content, arrangement, appearance and actions. |
| **Control from where you are** | A touchpad, directional remote, text input and window picker for the sofa, bed or desk. |
| **One connection for everyday tasks** | Remote control, files and microphone audio over local Wi-Fi/Ethernet or USB, with automatic connection switching available. |

## Where it comes in handy

- **PC in the study, TV in the living room?** When your PC is already connected to that display, use your phone to navigate and control playback from the sofa.
- **Already comfortable in bed?** Adjust the volume, pause a video or type on the PC without getting out from under the covers.
- **Have an old Android phone?** Give it a place beside the sofa or bed as a dedicated remote. Check the Android and WebView requirements below.
- **Want PC information without switching windows?** Put HuB beside your monitor for CPU, memory, network activity and playback controls, with your frequently used actions nearby.

## HuB — a dashboard that fits your routine

*15+ widgets, 50+ preset styles, extensive customization, and flexible positioning and sizing.*<br>
*Keep a phone beside your monitor for PC readings and playback controls, or make a dedicated shortcut panel for the apps you use most. Add a calendar, notes, photos or an animated desktop companion to make it your own.*

<p align="center"><img src="docs/assets/ui/hub-showcase.gif" width="820" alt="HuB layout customization, appearance changes, monitoring, media controls and animated companions"></p>

### A companion on your dashboard

**Supports Codex Pets V1 & V2 sprite-sheet formats.** Import a character in the PC editor and adjust its size, animation speed, movement and reactions.

Try the [four companion sheets and animated GIF example](https://github.com/kuiwaiwai/plumelink/tree/main/docs/assets/examples) included with the source. The example artwork is collected from the internet; copyright belongs to the original creators.

### Design the details

| Make it yours | Choose what matters to you |
| --- | --- |
| **Structure** | Different player layouts, monitor values, charts, rings, action groups and more; drag widgets into place and resize them in the PC editor. |
| **Content and behavior** | Choose readings, units and chart history; arrange media information; assign icons, key combinations or ordered action sequences. |
| **A coordinated look** | Seven appearance presets, or your own canvas, widget background, accent and text colors. Unify colors across the current orientation, then override individual widgets. |
| **Fine details** | Adjust typography, spacing, corners, borders, artwork, title visibility and control arrangements where supported. |
| **Portrait and landscape** | Independent 4×8 and 8×4 layouts: widget choices, positions, styles and colors can differ in each orientation. Double-tap the selected HuB tab for full screen. |
| **Save, sync and share** | Save drafts locally, sync one layout or the full library to paired phones, export layouts with their assets, or import layouts from a selected Android device. |

<details>
<summary>See the PC editor and the widget library</summary>

| Design on the PC | Choose a starting style |
| --- | --- |
| ![HuB editor with the dashboard and orientation-specific appearance controls](docs/assets/ui/desktop-hub-editor.png) | ![Widget library showing several monitor structures](docs/assets/ui/hub-widget-library.png) |

Previews use example data. On a connected phone, monitoring widgets read the PC and media controls follow its supported Windows media session.

</details>

After pairing, build in **HuB** on Windows, enable **HuB** in Android Settings, then choose a layout. **Save** keeps edits on the PC; **Save and sync** publishes the selected layout or the full library to paired phones. See the [HuB guide](docs/HUB.md) for widgets, customization and offline use.

## Control your PC

| Feature | What you can do |
| --- | --- |
| Touchpad | Move, tap to click, hold to drag, scroll with two fingers and pinch to zoom |
| Directional remote | Navigate with a D-pad, confirm or cancel; hold a direction to repeat and choose a dial size in Settings |
| Keyboard and windows | Send text to the focused PC field, find a window and switch to it |
| Shortcuts and media | Configure three shortcuts with your choice of icons, key combinations or editing, browsing, presentation and media presets |
| Quick launch | Open apps and folders configured under **Preferences → PC shortcuts** on Windows |

In landscape, swap the controls between sides or use focus mode to make more room. Save and switch shortcut plans under **More → Shortcut plans**. System media actions work with players that support Windows media keys.

Both apps support English, Simplified Chinese and Traditional Chinese, with light, dark and system themes. HuB keeps its own board appearance independently of the app theme.

## Files and microphone

**Files:** Share files from the Windows file page, then save them from **Files** on the phone. To send files to the PC, choose them in PlumeLink or use **Share → PlumeLink** from another Android app, review the list and confirm the target PC. Choose a receive folder on each device. The limit is 2 GB per file.

**Microphone:** Configure the output under **Preferences → Phone microphone** on Windows. To use the phone as a microphone in a website or recording app, send audio to `CABLE Input` in PlumeLink and select `CABLE Output` as the microphone in that app. Hold the phone’s microphone button to talk; slide up and hold for one second to keep recording after release. Use the stop button to end it.

[Microphone and file transfer guide](docs/REMOTE-AUDIO-TRANSFERS.md)

## At a glance

<table>
  <tr>
    <td colspan="2" align="center"><img src="docs/assets/ui/desktop-overview.png" width="820" alt="Windows overview with device status and pairing controls"><br>Windows overview</td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/assets/ui/android-touchpad-portrait.png" width="300" alt="Android touchpad in portrait"><br>Touchpad</td>
    <td width="50%" align="center"><img src="docs/assets/ui/android-dpad-portrait.png" width="300" alt="Android directional remote in portrait"><br>Directional remote</td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/assets/ui/android-touchpad-landscape.png" width="820" alt="Android touchpad and controls in landscape"><br>Landscape touchpad</td>
  </tr>
</table>

## Installation

Download both packages from [GitHub Releases](https://github.com/kuiwaiwai/plumelink/releases).

| Device | Package | Requirements |
| --- | --- | --- |
| Phone | Android APK | Android 8.0 or later; Android System WebView or Chrome as its WebView provider, version 85 or later |
| PC | Windows installer with VB-CABLE (`-setup-with-vb-cable.exe`) | Windows 10/11 x64 and Microsoft Edge WebView2 |

Install the APK on your phone and run the installer on your PC. Windows setup downloads WebView2 if it is missing. VB-CABLE is used to route the phone microphone into recording software; remote control and file transfers work without configuring the audio driver.

## Connect your phone

### Local network

1. Connect both devices to the same trusted local network. The PC can use Wi-Fi or Ethernet.
2. Open PlumeLink on the PC to display its QR code and six-digit pairing code.
3. Scan the QR code in the Android app, select a nearby PC or enter its address manually. Check the certificate fingerprint and complete pairing. The default service port is `17840`.

The phone remembers paired PCs. Manage each phone’s permissions or revoke access under **Devices** on Windows. Keep pairing codes private and use PlumeLink on a trusted network. See [Devices and permissions](docs/SECURITY.md).

### USB data cable

1. Enable USB debugging in the phone’s developer options, connect a data cable and approve the PC on the phone.
2. On Windows, open **Preferences → USB connection**, check for devices and connect your phone. The USB component is included in the installer.
3. On first use, compare the address and certificate with the PC’s USB panel, then enter its pairing code.

Remote control, text, window selection, files and microphone audio are available over USB with the same device permissions. USB tethering is not required.

Enable automatic USB/wireless switching in the phone’s connection panel. Saved PCs can also be woken on a supported local network. See [Connection switching and Wake PC](docs/INTERFACE.md#switch-connections-or-wake-a-pc) for setup, recovery and hardware requirements.

PlumeLink uses the open-source [QFastTransmission 0.2.0](https://github.com/kuiwaiwai/plumelink/tree/main/QFastTransmission) kernel to improve **consistency**, **reliability** and **stability**.

## Documentation and contributions

| Guide | Covers |
| --- | --- |
| [User guide](docs/INTERFACE.md) | Pairing, connection switching, Wake PC and everyday controls |
| [HuB](docs/HUB.md) | Widgets, independent layouts, appearance, companions and sync |
| [Microphone and file transfers](docs/REMOTE-AUDIO-TRANSFERS.md) | Audio routing, receive folders and transfer results |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Connection, input, microphone and file problems |
| [Devices and permissions](docs/SECURITY.md) · [Privacy policy](PRIVACY.md) | Access control, PC identity and stored data |

Questions, bug reports and contributions are welcome through [GitHub Issues](https://github.com/kuiwaiwai/plumelink/issues) and pull requests. See [Contributing](CONTRIBUTING.md) for build requirements and commands.

PlumeLink is licensed under [MIT](LICENSE). Third-party components and the audio driver retain their own terms: [Third-party notices](THIRD_PARTY_NOTICES.md).

## Community

[LINUX DO](https://linux.do/)
