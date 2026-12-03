# Local person segmentation

Open **Background**, expand **Remove background**, and choose one photo or
**All photos**. Apply a transparent, blurred, solid, gradient, or uploaded
background. **Show original** compares against the untouched photo. A
successful application produces one undo step.

The editor uses MediaPipe Tasks Vision 1.2.3 with the Selfie Segmenter square
Float16 model v1. The model is 249,537 bytes, identified by SHA-256
`191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b`. MediaPipe
and the model use Apache 2.0. The exact model binary and license accompany
the repository. [Image Segmenter documentation](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter)
· [Model card](https://developers.google.com/ml-kit/images/vision/selfie-segmentation/selfie-model-card.pdf)
· [MediaPipe license](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE)

The browser starts a module worker when the tool is first applied. The
CPU delegate runs inference on bounded input pixels using the vision runtime.
The service worker caches the versioned runtime and model on demand. The Wasm
binary is 14,665,738 bytes on disk before HTTP compression, and neither it nor
the model belongs to the mandatory offline precache. The inference worker
allows data requests only to the Photobooth origin and accepts only GET.
Photographs, masks, and rendered compositions stay in the browser.

New projects retain the original, the confidence-derived alpha mask, the
composited photo, and the replacement settings as separate data. Reapplying
a background reuses the mask. Projects using the old vignette format can
reopen and restore their original photo.

The model is trained for prominent people and can miss small or partially
visible subjects. Fine hair, low light, crowded scenes, and busy backgrounds
can produce soft or incomplete outlines. Subject cutout output is bounded
to 2,048 pixels on its longest edge. The original remains available at its
saved quality.
