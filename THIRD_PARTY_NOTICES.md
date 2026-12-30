# Third-party notices

Hot Rodryk is under the BSD 3-Clause License (see `LICENSE`). It includes the code below, which keeps its own license. The game has no other
third-party code, art, fonts, music or sounds: those are all made in code by this project.

## three.js r187

Unmodified files from the npm package `three` 0.187.0, in `game/vendor/`:

- `three.module.js` and `three.core.js`
- `jsm/math/SimplexNoise.js`
- `jsm/postprocessing/`: `EffectComposer.js`, `GTAOPass.js`, `MaskPass.js`, `Pass.js`, `RenderPass.js`, `ShaderPass.js`, `UnrealBloomPass.js`
- `jsm/shaders/`: `CopyShader.js`, `GTAOShader.js`, `LuminosityHighPassShader.js`, `PoissonDenoiseShader.js`
- `jsm/utils/BufferGeometryUtils.js`

Source: <https://github.com/mrdoob/three.js>. `SimplexNoise.js` says it is based on "Simplex noise demystified" by Stefan Gustavson (2005).

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## Earcut 3.0.2

Included inside `three.core.js`. Source: <https://github.com/mapbox/earcut>.

```
ISC License

Copyright (c) 2024, Mapbox

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

## Tools used only for development

These are installed by `npm install`, are not in this repository, and are not part of the game or any build of it.

- esbuild 0.28.2: MIT
- Playwright 1.66.0: Apache 2.0
- Wrangler 4.176.0: MIT or Apache 2.0. Among the packages it installs is sharp, whose image library (libvips) is LGPL 3.0 or later
