# Camera and device verification

| Platform | Browser or mode | Camera evidence |
| --- | --- | --- |
| macOS arm64 | Playwright Chromium | Synthetic stream, readiness, mirroring, track shutdown, capability controls, GIF and video |
| macOS arm64 | Playwright WebKit | Browser-engine and sample-capture checks. Physical camera pending |
| macOS arm64 | Playwright Firefox | Browser-engine checks with an isolated app-data directory. Physical camera pending |
| macOS | Safari installed browser | Physical camera verification pending |
| Windows | Chrome or Edge | Physical camera verification pending |
| iOS | Safari and installed PWA | Physical device verification pending |
| Android | Chrome and installed PWA | Physical device verification pending |

The iPhones reported by Xcode were offline and Android Debug Bridge listed no
connected devices. Responsive browser tests exercise mobile layouts and touch
controls. Chromium's fake camera exercises media handling through a
deterministic stream. The table distinguishes those runs from physical checks.

## Manual camera pass

1. Open a standalone build over HTTPS in Safari on iOS and Chrome on Android.
   Check portrait and landscape, then repeat from the installed home-screen
   app where available.
2. Deny access once and confirm that the app stays in camera mode and offers a
   retry. Re-enable access in the browser settings and check the first frame.
3. Switch between front and rear cameras. Confirm the default mirror direction
   and the manual override. Hold written text up to the camera for comparison.
4. Enable the grid, take a portrait, and compare the indicated crop with the
   editor and exported slot. Repeat with a landscape sensor orientation.
5. Lock the screen, switch apps, switch tabs, and leave the capture route.
   Confirm the camera indicator goes off and capture can be started again.
6. Try available hardware controls, import from the photo library, and export
   with Download and the native share sheet. Record device, browser and OS
   versions, negotiated frame size, and any failures.

See [Playwright Firefox issue #42768](https://github.com/microsoft/playwright/issues/42768)
for the macOS profile failure. Firefox testing uses a temporary
`CFFIXED_USER_HOME` on macOS and directs its downloads into a separate
temporary artifacts folder. It configures the test browser to save files
instead of opening formats such as WebP internally. These preferences
apply to the Playwright session.
