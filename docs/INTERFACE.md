# User guide

[Overview](../README.md) · [简体中文首页](../README.zh-CN.md) · [Troubleshooting](TROUBLESHOOTING.md)

Install both apps using the [packages and system requirements](../README.md#installation). This guide covers pairing and everyday use; see [HuB](HUB.md) for dashboard design or [Microphone and file transfers](REMOTE-AUDIO-TRANSFERS.md) for audio routing and receive folders.

[Connect your devices](#connect-your-devices) · [Android controls](#android) · [Windows controls](#windows) · [Languages](#languages)

## Connect your devices

### Local network

1. Connect the phone and PC to the same trusted local network. The PC can use Wi-Fi or Ethernet.
2. Open PlumeLink on the PC. In the Android app, scan its QR code, select a nearby PC or enter its displayed address and port. The default port is `17840`.
3. Compare the address and certificate fingerprint with the PC, then enter its current six-digit pairing code when asked.

The phone remembers paired PCs. Manage permissions or revoke a phone under **Devices** on Windows. See [Devices and permissions](SECURITY.md) for access control and certificate changes.

### USB data cable

1. Enable USB debugging in Android's developer options, connect a data cable and approve this PC on the phone.
2. Open **Preferences → USB connection** on Windows, detect devices and connect the phone. The installer includes the USB component.
3. On first use, compare the address and certificate with the PC's USB panel, then enter its pairing code.

Remote control, text, window selection, file transfers and microphone audio use the same device permissions over USB. USB tethering is not required. Reconnecting the cable restores a phone selected during the current PC session. After restarting PlumeLink on Windows, select that phone again; its pairing is retained.

### Switch connections or wake a PC

**Automatic switching:** Enable it in the phone's connection panel to prefer USB and use a verified wireless address for the same PC when USB is unavailable. Choosing a wired or wireless entry manually keeps that choice until automatic switching is enabled again. Recording, file operations and active input must finish or settle before switching channels.

**Wake PC:** Connect once while the PC is awake to save its wired network information. When it is offline, choose **Wake PC** from the saved-PC menu or connection panel. The phone sends a local network request and waits for a verified response before reconnecting.

The PC normally needs a wired network adapter with Wake-on-LAN enabled in its firmware and Windows settings. Support depends on hardware, power state and network configuration. Reconnection requires PlumeLink to be running with wireless connections enabled; **Start at Windows sign-in** helps restore access after signing in to Windows.

For connection errors, see [Troubleshooting](TROUBLESHOOTING.md).

## Interface

<table>
  <tr>
    <td colspan="2" align="center"><img src="assets/ui/desktop-overview.png" width="820" alt="Windows overview with device status and pairing controls"><br>Windows overview</td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="assets/ui/android-touchpad-portrait.png" width="300" alt="Android touchpad in portrait"><br>Touchpad</td>
    <td width="50%" align="center"><img src="assets/ui/android-dpad-portrait.png" width="300" alt="Android directional remote in portrait"><br>Directional remote</td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/ui/android-touchpad-landscape.png" width="820" alt="Android touchpad and controls in landscape"><br>Landscape touchpad</td>
  </tr>
</table>

## Android

### HuB dashboard

Enable **Settings → HuB** to add a dashboard tab. Build layouts in the PC's **HuB** editor, choose **Save and sync**, then select a layout on the phone under **Settings → HuB layouts**.

Combine monitoring, PC media controls, shortcuts, clocks, notes, images and a desktop companion. Each family offers base styles with further content, appearance and action controls. Portrait and landscape are configured independently. Swipe between pages; double-tap the selected HuB tab for full screen and press Back to restore navigation. Cached layouts remain available offline; PC commands and live readings need a connection.

The [HuB guide](HUB.md) covers the widget library, coordinated colors, independent layouts, file export and importing from a selected phone.

### Remote controls

Choose the touchpad or directional remote under **Settings → Touch and feedback**. Adjust the dial size to suit your hand. Hold a direction to repeat; release it or slide outside the button to stop. The confirm button runs once per press.

In landscape, use the opposing arrows to swap sides and the diagonal arrows to hide or show navigation. Focus mode gives the controls more room.

The Remote page's playback row sends Space and arrow keys to the focused PC player. HuB's media widget controls the displayed Windows media session; see [PC media and volume](HUB.md#pc-media-and-volume) for supported controls.

**Volume keys control PC** is off by default. Enable it to adjust PC volume with the phone’s physical keys while on the connected Remote page with remote-control permission. Opening a menu, changing pages or leaving the app stops repetition.

### Shortcuts and plans

Choose an action and icon for each of the three shortcut slots. You can use a preset or assign keys and combinations with Ctrl, Alt, Shift or Win.

Save the current three actions and icons under **Settings → Shortcuts → Shortcut plans**, or switch plans under **More → Shortcut plans**. Preview the keys before applying a plan. Each PC can have eight saved plans. Applying a plan does not execute its keys, and deleting one keeps your current shortcuts.

For PowerPoint, choose the presentation preset to use previous page, black screen and next page from More. Keep the slide show in front. Tap black screen again to restore the picture; use Esc to leave the show. Start slideshow and From this slide can be assigned separately.

### Windows and quick launch

Open **More → Switch windows** to choose a PC window. Tap Search to filter by title or app name; separate keywords with spaces. Clear the search to show all windows, or press Back to collapse the search bar.

On Windows, add apps or folders under **Preferences → PC shortcuts**. Assign **Quick launch** to a phone shortcut to access them. Search by name at the top of the sheet. You can close the sheet while an app opens; check the PC to see whether its window is in front.

### Connection and background use

The connection page adapts to portrait and landscape. Rotating the phone preserves a draft PC name, location or address.

**Keep app running** is on by default. A native foreground service maintains the connection when the screen is off. Returning to the app starts a fresh input session; earlier keys and drags are not replayed. **Background settings** opens the system controls for battery restrictions. See [Background connection help](TROUBLESHOOTING.md#connection-stops-in-the-background).

Use **Files** to send or save files and the microphone button to talk. For receive folders, continuous recording and audio routing, see [Microphone and file transfers](REMOTE-AUDIO-TRANSFERS.md).

| Landscape directional remote |
| --- |
| ![Android directional remote in landscape](assets/ui/android-dpad-landscape.png) |

## Windows

The overview shows pairing details and connection status. Use **Devices** to manage permissions, **Files** to share and receive files, **HuB** to design and publish dashboards, and **Preferences** to change the language, theme, service port and pairing-code interval.

Pairing credentials, network addresses and personal device and directory information are masked in the screenshots.

<table>
  <tr>
    <th>Devices</th>
    <th>File transfers</th>
  </tr>
  <tr>
    <td width="50%"><img src="assets/ui/desktop-devices.png" width="400" alt="Manage phone permissions"></td>
    <td width="50%"><img src="assets/ui/desktop-files.png" width="400" alt="Share files and choose a receive folder"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="assets/ui/desktop-preferences.png" width="820" alt="Windows appearance and connection settings"><br>Preferences</td>
  </tr>
</table>

## Languages

Both apps support English, Simplified Chinese and Traditional Chinese.

| English | 简体中文 | 繁體中文 |
| --- | --- | --- |
| ![English Windows overview](assets/ui/desktop-en.png) | ![简体中文连接工作台](assets/ui/desktop-zh-hans.png) | ![繁體中文連接工作臺](assets/ui/desktop-zh-hant.png) |
