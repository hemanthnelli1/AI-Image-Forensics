# Beyond the Pixels

This extension mounts after Results only when both report links are present. All styles live under .bpx and all animations use bp- names. The Entry boundary defers import until the report is near the viewport. Image processing uses a separate worker. No extra upload is needed.

## Component sources

- [Aceternity UI](https://ui.aceternity.com/) registry components [Text Generate Effect](https://ui.aceternity.com/registry/text-generate-effect.json), [Lens](https://ui.aceternity.com/registry/lens.json) and [Compare](https://ui.aceternity.com/registry/compare.json) are adapted for local typography, pointer capture, accessible controls, arbitrary image aspect ratios and reduced motion. The timeline, animated placeholders, canvas reveal and lighting are custom implementations. No Three.js dependency is needed.
- [Magic UI](https://magicui.design/) registry components [Border Beam](https://magicui.design/r/border-beam.json) and [Orbiting Circles](https://magicui.design/r/orbiting-circles.json) use a masked path and responsive container units. Animated List and Animated Beam use local Motion transitions and SVG paths.
- [React Bits Magnet](https://reactbits.dev/animations/magnet) adapted to use local pointer events and Motion springs without a window-level listener.
- [Motion](https://motion.dev/docs/react-use-scroll) is provided by the existing framer-motion package.
- [Tesseract.js](https://github.com/naptha/tesseract.js) runs optional English OCR. The unmodified 4.0.0_best_int English model from @tesseract.js-data/eng 1.0.0 in public/beyond-ocr carries the Apache 2.0 license. It loads by its fixed filename only when requested.

## Reproduce

Run npm ci, node --test src/beyond/evidence.test.js and npm run build from frontend. With a running API, upload a JPEG and wait for the report links. Check that no extension appears before both links, then scroll past them. Compare the file hash with Get-FileHash. Select Texture, open Pixel Lab, move the split with the pointer or arrow keys, change the overlay, zoom, pan, select a region and reset. Try a PNG to see why ELA is gated. Ask about metadata and switch files to verify state resets. Repeat at 390 px and with reduced motion enabled.

## Limits

The context rules inspect brightness, edge orientation, flat colour, palette, EXIF hints and optional text layout. They are estimates without calibrated accuracy. A generated image can look photographic. Image context never changes the verdict. SHA-256 identifies exact bytes. The 64-bit dHash is for similarity only. The C2PA check can only flag a possible marker and does not validate signatures. Browser sampling, colour management and orientation affect pixel measurements. Edge and residual layers use a maximum side of 1024 pixels. Coordinates are mapped to the displayed original. Frequency and texture plots have their own axes and are displayed separately. Answers use deterministic keyword matching. No source lookup, biometric identification, model attribution or authentication is performed.

## Third-party notices

MIT License

Copyright (c) Magic UI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

MIT + Commons Clause License Condition v1.0

Copyright (c) 2026 David Haz

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, and distribute the Software **as part of an application, website, or product**, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

## Commons Clause Restriction

You may use this Software, including for any commercial purpose, **so long as you do not sell, sublicense, or redistribute the components themselves-whether alone, in a bundle, or as a ported version.**

The same restriction covers the React Bits tools (Background Studio, Texture Lab, Shape Magic, Center Stage, Sound Lab and any tools added later) and the sounds in the sound library. **You may not sell, sublicense, or redistribute the tools or the sounds themselves, or offer the tools or a substantially similar copy of them as a hosted service-whether alone, in a bundle, or as a ported version.**

What you make with the tools is yours to use. You can use exported code, images, videos, and audio files in any personal or commercial application, website, or product, including paid ones. **You may not sell or redistribute the exports on their own, either individually or as the product itself, such as a sound, texture, background, or template pack.**

## No Warranty

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
