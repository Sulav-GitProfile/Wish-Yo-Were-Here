(() => {
  "use strict";

  const backdrop = document.getElementById("backdrop");
  const canvas = document.getElementById("mosaic");
  const prismCanvas = document.getElementById("prism");
  const prismRaysCanvas = document.getElementById("prism-rays");
  const pixelRevealCanvas = document.getElementById("pixel-reveal");
  const pixelGlowCanvas = document.getElementById("pixel-glow");
  const prismFullCanvas = document.createElement("canvas");
  const titleCanvas = document.getElementById("title");
  const jarCanvas = document.getElementById("jar");
  const fishCanvas = document.getElementById("fish-swim");
  const artwork = document.querySelector(".artwork");
  const prismFigure = document.querySelector(".prism-art");
  const titleWrap = document.querySelector(".album-title");
  const jarFigure = document.querySelector(".fish-jar");
  const bgCtx = backdrop.getContext("2d", { alpha: false });
  const ctx = canvas.getContext("2d", { alpha: true });
  const prismCtx = prismCanvas.getContext("2d", { alpha: true });
  const prismRaysCtx = prismRaysCanvas.getContext("2d", { alpha: true });
  const pixelRevealCtx = pixelRevealCanvas.getContext("2d", { alpha: true });
  const pixelGlowCtx = pixelGlowCanvas.getContext("2d", { alpha: true });
  const prismFullCtx = prismFullCanvas.getContext("2d", { alpha: true });
  const titleCtx = titleCanvas.getContext("2d", { alpha: true });
  const jarCtx = jarCanvas.getContext("2d", { alpha: true });
  const fishCtx = fishCanvas.getContext("2d", { alpha: true });

  const SETTINGS = {
    // Larger blocks keep the handshake, faces, clothing and flames legible.
    targetCellCss: 7.5,
    minColumns: 52,
    maxColumns: 320,
    // The wall mosaic uses slightly finer cells and much lighter seams, so it
    // reads as the same pixel material without competing with the figures.
    // 0.875 keeps it ~12% finer than the figures; backgroundCellCss caps that
    // so large screens keep a steady wall-pixel size.
    backgroundCellRatio: 0.875,
    backgroundCellCss: 6.5,
    // Seam darkness: 0.24 = each foreground seam is 24% darker than its pixel,
    // 0.12 = the background grid stays clearly visible but more subtle.
    seamStrength: 0.24,
    backgroundSeamStrength: 0.12,
    // Seam thickness in CSS pixels, snapped to whole device pixels so every
    // block edge stays sharp (1 device pixel on 1x-3x displays, 2 on 4x).
    gapCss: 0.45,
    // The golden fish jar uses the same larger building blocks on desktop while
    // keeping enough columns on small screens for both fish to stay legible.
    jarTargetCellCss: 7.5,
    jarMinColumns: 36,
    jarMaxColumns: 56,
    jarSeamStrength: 0.22,
    prismTargetCellCss: 7.5,
    prismMinColumns: 30,
    prismMaxColumns: 120,
    prismSeamStrength: 0.18,
    // Pixel title: 89 x 9 cells, seams a touch lighter than the figures.
    titleSeamStrength: 0.14,
  };

  
  const TITLE_FONT = {
    W: ["10001", "10001", "10001", "10001", "10101", "10101", "01010"],
    I: ["111", "010", "010", "010", "010", "010", "111"],
    S: ["0111", "1000", "1000", "0110", "0001", "0001", "1110"],
    H: ["1001", "1001", "1001", "1111", "1001", "1001", "1001"],
    Y: ["1001", "1001", "0110", "0110", "0110", "0110", "0110"],
    O: ["0110", "1001", "1001", "1001", "1001", "1001", "0110"],
    U: ["1001", "1001", "1001", "1001", "1001", "1001", "0110"],
    E: ["1111", "1000", "1000", "1110", "1000", "1000", "1111"],
    R: ["1110", "1001", "1001", "1110", "1010", "1001", "1001"],
  };
  const TITLE_TEXT = "WISH YOU WERE HERE";
  const TITLE_COLOR = [0, 0, 0];

  const backgroundImage = new Image();
  backgroundImage.decoding = "async";
  const prismImage = new Image();
  prismImage.decoding = "async";
  let prismSource = null;
  const cutout = new Image();
  cutout.decoding = "async";
  const jarImage = new Image();
  jarImage.decoding = "async";
  let jarBaseImage = null;
  let fishAssets = [];
  let swimmingFish = [];
  let fishAnimationId = null;
  let fishAnimationTime = 0;

  let imagesReady = false;
  let resizeTimer = 0;
  let dprQuery = null;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const sampleCanvas = document.createElement("canvas");
  const sampleCtx = sampleCanvas.getContext("2d", {
    alpha: true,
    willReadFrequently: true,
  });
  const pixelRevealSourceCanvas = document.createElement("canvas");
  const pixelRevealSourceCtx = pixelRevealSourceCanvas.getContext("2d", {
    alpha: false,
    willReadFrequently: true,
  });
  const pixelRevealMaskCanvas = document.createElement("canvas");
  const pixelRevealMaskCtx = pixelRevealMaskCanvas.getContext("2d", {
    alpha: true,
    willReadFrequently: true,
  });
  pixelRevealCanvas.classList.add("pixel-reveal-layer");
  pixelRevealCanvas.setAttribute("aria-hidden", "true");
  pixelGlowCanvas.classList.add("pixel-glow-layer");
  pixelGlowCanvas.setAttribute("aria-hidden", "true");
  const seamCanvas = document.createElement("canvas");
  const seamCtx = seamCanvas.getContext("2d", { alpha: true });

  const fireCanvas = document.createElement("canvas");
  const fireCtx = fireCanvas.getContext("2d", { alpha: true });
  fireCanvas.classList.add("fire-pixels");
  fireCanvas.style.position = "absolute";
  fireCanvas.style.inset = "0";
  fireCanvas.style.width = "100%";
  fireCanvas.style.height = "100%";
  fireCanvas.style.display = "block";
  fireCanvas.style.background = "transparent";
  fireCanvas.style.pointerEvents = "none";
  fireCanvas.style.userSelect = "none";
  fireCanvas.style.imageRendering = "pixelated";
  fireCanvas.setAttribute("aria-hidden", "true");
  artwork.style.position = "relative";
  artwork.appendChild(fireCanvas);

  let fireRAFId = null;
  let fireRegions = [];
  let lastFireTimestamp = 0;
  let prismRevealAnimationId = null;
  let prismRevealStartTime = 0;
  let prismRayCells = [];
  let prismRayLayout = null;
  const PRISM_REVEAL_DURATION_MS = 8000;
  const PRISM_REVEAL_HOLD_MS = 1500;
  let pixelRevealAnimationId = null;
  let pixelRevealStartedAt = null;
  let pixelRevealPausedAt = null;
  let pixelRevealHasStarted = false;
  let pixelRevealActive = false;
  let pixelRevealComplete = false;
  let pixelRevealTiles = [];
  let pixelRevealActiveTiles = [];
  let pixelRevealGlowTiles = [];
  let pixelRevealNextTileIndex = 0;
  let pixelRevealTargets = [];
  let pixelRevealWidth = 0;
  let pixelRevealHeight = 0;
  const PIXEL_REVEAL_DURATION_MS = 7200;
  const PIXEL_REVEAL_SEQUENCE_MS = 6000;
  const PIXEL_APPEAR_DURATION_MS = 420;
  const PIXEL_REVEAL_INITIAL_DELAY_MS = 2000;
  let pixelRevealEndTime = PIXEL_REVEAL_DURATION_MS;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function fillSample(source, sx, sy, sw, sh, columns, rows) {
    if (sampleCanvas.width !== columns) sampleCanvas.width = columns;
    if (sampleCanvas.height !== rows) sampleCanvas.height = rows;
    sampleCtx.clearRect(0, 0, columns, rows);
    sampleCtx.imageSmoothingEnabled = true;
    sampleCtx.imageSmoothingQuality = "high";
    sampleCtx.drawImage(source, sx, sy, sw, sh, 0, 0, columns, rows);
  }

  function makePrismTransparent(source) {
    const prepared = document.createElement("canvas");
    prepared.width = source.naturalWidth;
    prepared.height = source.naturalHeight;
    const preparedCtx = prepared.getContext("2d", { alpha: true });
    preparedCtx.drawImage(source, 0, 0);

    const image = preparedCtx.getImageData(0, 0, prepared.width, prepared.height);
    const pixels = image.data;
    const apex = { x: prepared.width * 0.506, y: prepared.height * 0.244 };
    const leftBase = { x: prepared.width * 0.35, y: prepared.height * 0.513 };
    const rightBase = { x: prepared.width * 0.658, y: prepared.height * 0.513 };

    for (let y = 0; y < prepared.height; y += 1) {
      const progress = (y - apex.y) / (leftBase.y - apex.y);
      const prismLeft = apex.x + (leftBase.x - apex.x) * progress;
      const prismRight = apex.x + (rightBase.x - apex.x) * progress;
      for (let x = 0; x < prepared.width; x += 1) {
        const i = (y * prepared.width + x) * 4;
        const brightness = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
        const insidePrism =
          progress >= 0 && progress <= 1 && x >= prismLeft && x <= prismRight;

        if (insidePrism && brightness < 84) {
          const lift = 84 - brightness;
          pixels[i] += lift;
          pixels[i + 1] += lift;
          pixels[i + 2] += lift;
        } else if (!insidePrism && brightness <= 8) {
          pixels[i + 3] = 0;
        } else if (!insidePrism && brightness < 24) {
          pixels[i + 3] = Math.round((pixels[i + 3] * (brightness - 8)) / 16);
        }
      }
    }

    preparedCtx.putImageData(image, 0, 0);
    preparedCtx.strokeStyle = "#fff";
    preparedCtx.lineWidth = source.naturalWidth * 0.022;
    preparedCtx.beginPath();
    preparedCtx.moveTo(0, source.naturalHeight * 0.483);
    preparedCtx.lineTo(source.naturalWidth * 0.433, source.naturalHeight * 0.37);
    preparedCtx.stroke();

    preparedCtx.strokeStyle = "#242424";
    preparedCtx.lineWidth = source.naturalWidth * 0.018;
    preparedCtx.lineJoin = "miter";
    preparedCtx.beginPath();
    preparedCtx.moveTo(apex.x, apex.y);
    preparedCtx.lineTo(rightBase.x, rightBase.y);
    preparedCtx.lineTo(leftBase.x, leftBase.y);
    preparedCtx.closePath();
    preparedCtx.stroke();

    return prepared;
  }

  const FISH_SPECS = [
    {
      id: "left",
      x: 88,
      y: 262,
      width: 176,
      height: 144,
      tail: { x: 4, y: 30, width: 80, height: 95, pivotX: 74, pivotY: 69 },
      initialX: 0.27,
      initialY: 0.56,
      baseFacing: 1,
    },
    {
      id: "right",
      x: 282,
      y: 252,
      width: 206,
      height: 143,
      tail: { x: 126, y: 24, width: 79, height: 104, pivotX: 137, pivotY: 70 },
      initialX: 0.71,
      initialY: 0.54,
      baseFacing: -1,
    },
  ];

  function isGoldFishPixel(data, index) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    return (
      data[index + 3] > 24 &&
      r > 48 &&
      r > g * 1.08 &&
      r - g > 10 &&
      g > b * 1.08 &&
      b < 155
    );
  }

  function createPixelGlowCanvas(spriteCanvas, columns, rows, dpr) {
    const sampled = sampleCtx.getImageData(0, 0, columns, rows);
    const radius = 3;
    const glowColumns = columns + radius * 2;
    const glowRows = rows + radius * 2;
    const mask = new Uint8Array(glowColumns * glowRows);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        const sourceIndex = (row * columns + col) * 4;
        if (sampled.data[sourceIndex + 3] > 24) {
          mask[(row + radius) * glowColumns + col + radius] = 1;
        }
      }
    }

    const glow = document.createElement("canvas");
    const cellWidth = spriteCanvas.width / columns;
    const cellHeight = spriteCanvas.height / rows;
    glow.width = Math.round(glowColumns * cellWidth);
    glow.height = Math.round(glowRows * cellHeight);
    const glowCtx = glow.getContext("2d", { alpha: true });
    const gap = Math.max(1, Math.round(dpr * SETTINGS.gapCss));
    const inset = gap / 2;

    for (let row = 0; row < glowRows; row += 1) {
      for (let col = 0; col < glowColumns; col += 1) {
        if (mask[row * glowColumns + col]) continue;
        let distance = radius + 1;
        for (let dy = -radius; dy <= radius; dy += 1) {
          for (let dx = -radius; dx <= radius; dx += 1) {
            const x = col + dx;
            const y = row + dy;
            if (
              x >= 0 &&
              x < glowColumns &&
              y >= 0 &&
              y < glowRows &&
              mask[y * glowColumns + x]
            ) {
              distance = Math.min(distance, Math.max(Math.abs(dx), Math.abs(dy)));
            }
          }
        }

        if (distance > radius) continue;
        glowCtx.fillStyle =
          distance === 1
            ? "rgba(255, 202, 82, 0.48)"
            : distance === 2
              ? "rgba(255, 164, 55, 0.24)"
              : "rgba(255, 132, 32, 0.1)";
        glowCtx.fillRect(
          col * cellWidth + inset,
          row * cellHeight + inset,
          Math.max(1, cellWidth - gap),
          Math.max(1, cellHeight - gap)
        );
      }
    }

    return {
      canvas: glow,
      offsetX: radius * cellWidth,
      offsetY: radius * cellHeight,
    };
  }

  function applyFishPixelOutline(spriteCanvas, columns, rows, dpr) {
    const sampled = sampleCtx.getImageData(0, 0, columns, rows);
    const mask = new Uint8Array(columns * rows);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        const sourceIndex = (row * columns + col) * 4;
        if (sampled.data[sourceIndex + 3] > 24) {
          mask[row * columns + col] = 1;
        }
      }
    }

    const cellWidth = spriteCanvas.width / columns;
    const cellHeight = spriteCanvas.height / rows;
    const outlineCtx = spriteCanvas.getContext("2d");
    const gap = Math.max(1, Math.round(dpr * SETTINGS.gapCss));
    const inset = gap / 2;
    outlineCtx.globalCompositeOperation = "source-atop";
    outlineCtx.fillStyle = "rgba(75, 45, 20, 0.58)";

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        if (!mask[row * columns + col]) continue;
        let isEdge = false;
        for (let dy = -1; dy <= 1 && !isEdge; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const x = col + dx;
            const y = row + dy;
            if (
              (x < 0 || x >= columns || y < 0 || y >= rows) ||
              !mask[y * columns + x]
            ) {
              isEdge = true;
              break;
            }
          }
        }
        if (!isEdge) continue;

        outlineCtx.fillRect(
          col * cellWidth + inset,
          row * cellHeight + inset,
          Math.max(1, cellWidth - gap),
          Math.max(1, cellHeight - gap)
        );
      }
    }
    outlineCtx.globalCompositeOperation = "source-over";
  }

  function createFishAssets(source) {
    const width = source.naturalWidth;
    const height = source.naturalHeight;
    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = width;
    sourceCanvas.height = height;
    const sourceCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });
    sourceCtx.drawImage(source, 0, 0);

    const sourceImage = sourceCtx.getImageData(0, 0, width, height);
    const sourcePixels = sourceImage.data;
    const fishMask = new Uint8Array(width * height);

    for (const spec of FISH_SPECS) {
      const xEnd = Math.min(width, spec.x + spec.width);
      const yEnd = Math.min(height, spec.y + spec.height);
      for (let y = spec.y; y < yEnd; y += 1) {
        for (let x = spec.x; x < xEnd; x += 1) {
          const index = (y * width + x) * 4;
          if (isGoldFishPixel(sourcePixels, index)) fishMask[y * width + x] = 1;
        }
      }
    }

    for (let iteration = 0; iteration < 3; iteration += 1) {
      const expanded = fishMask.slice();
      for (const spec of FISH_SPECS) {
        const xEnd = Math.min(width, spec.x + spec.width);
        const yEnd = Math.min(height, spec.y + spec.height);
        for (let y = spec.y + 1; y < yEnd - 1; y += 1) {
          for (let x = spec.x + 1; x < xEnd - 1; x += 1) {
            const offset = y * width + x;
            if (fishMask[offset]) continue;
            if (
              fishMask[offset - 1] ||
              fishMask[offset + 1] ||
              fishMask[offset - width] ||
              fishMask[offset + width]
            ) {
              expanded[offset] = 1;
            }
          }
        }
      }
      fishMask.set(expanded);
    }

    const baseImage = sourceCtx.getImageData(0, 0, width, height);
    const basePixels = baseImage.data;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (!fishMask[y * width + x]) continue;
        const index = (y * width + x) * 4;
        let left = null;
        let right = null;
        for (let distance = 1; distance <= 48 && (!left || !right); distance += 1) {
          if (!left && x - distance >= 0 && !fishMask[y * width + x - distance]) {
            const candidate = (y * width + x - distance) * 4;
            if (basePixels[candidate + 3] > 0) left = candidate;
          }
          if (
            !right &&
            x + distance < width &&
            !fishMask[y * width + x + distance]
          ) {
            const candidate = (y * width + x + distance) * 4;
            if (basePixels[candidate + 3] > 0) right = candidate;
          }
        }

        if (left && right) {
          for (let channel = 0; channel < 3; channel += 1) {
            basePixels[index + channel] = Math.round(
              (basePixels[left + channel] + basePixels[right + channel]) / 2
            );
          }
        } else {
          const sample = left || right;
          if (sample) {
            basePixels[index] = basePixels[sample];
            basePixels[index + 1] = basePixels[sample + 1];
            basePixels[index + 2] = basePixels[sample + 2];
          } else {
            basePixels[index] = 70;
            basePixels[index + 1] = 142;
            basePixels[index + 2] = 184;
          }
        }
      }
    }
    sourceCtx.putImageData(baseImage, 0, 0);

    const fish = FISH_SPECS.map((spec) => {
      const body = document.createElement("canvas");
      const tail = document.createElement("canvas");
      body.width = tail.width = spec.width;
      body.height = tail.height = spec.height;
      const bodyCtx = body.getContext("2d");
      const tailCtx = tail.getContext("2d");
      const bodyImage = bodyCtx.createImageData(spec.width, spec.height);
      const tailImage = tailCtx.createImageData(spec.width, spec.height);

      for (let localY = 0; localY < spec.height; localY += 1) {
        for (let localX = 0; localX < spec.width; localX += 1) {
          const sourceX = spec.x + localX;
          const sourceY = spec.y + localY;
          if (sourceX >= width || sourceY >= height) continue;
          const sourceIndex = (sourceY * width + sourceX) * 4;
          if (!fishMask[sourceY * width + sourceX]) continue;

          const inTail =
            localX >= spec.tail.x &&
            localX < spec.tail.x + spec.tail.width &&
            localY >= spec.tail.y &&
            localY < spec.tail.y + spec.tail.height;
          const targetImage = inTail ? tailImage : bodyImage;
          const targetIndex = (localY * spec.width + localX) * 4;
          const brightness = Math.max(
            sourcePixels[sourceIndex],
            sourcePixels[sourceIndex + 1],
            sourcePixels[sourceIndex + 2]
          );
          if (brightness < 145) {
            targetImage.data[targetIndex] = Math.round(sourcePixels[sourceIndex] * 0.9);
            targetImage.data[targetIndex + 1] = Math.round(
              sourcePixels[sourceIndex + 1] * 0.9
            );
            targetImage.data[targetIndex + 2] = Math.round(
              sourcePixels[sourceIndex + 2] * 0.9
            );
            targetImage.data[targetIndex + 3] = sourcePixels[sourceIndex + 3];
          } else if (isGoldFishPixel(sourcePixels, sourceIndex)) {
            targetImage.data[targetIndex] = Math.min(
              255,
              Math.round(sourcePixels[sourceIndex] * 1.22 + 14)
            );
            targetImage.data[targetIndex + 1] = Math.min(
              255,
              Math.round(sourcePixels[sourceIndex + 1] * 1.2 + 10)
            );
            targetImage.data[targetIndex + 2] = Math.min(
              255,
              Math.round(sourcePixels[sourceIndex + 2] * 1.13 + 5)
            );
            targetImage.data[targetIndex + 3] = sourcePixels[sourceIndex + 3];
          } else {
            targetImage.data.set(sourcePixels.subarray(sourceIndex, sourceIndex + 4), targetIndex);
          }
        }
      }

      bodyCtx.putImageData(bodyImage, 0, 0);
      tailCtx.putImageData(tailImage, 0, 0);
      return {
        ...spec,
        body,
        tail,
      };
    });

    return { base: sourceCanvas, fish };
  }

  function renderBackdrop(dpr, requestedCellCss) {
    const rect = backdrop.getBoundingClientRect();
    const cssWidth = rect.width;
    const cssHeight = rect.height;
    if (cssWidth < 2 || cssHeight < 2) return;

    const columns = Math.max(1, Math.round(cssWidth / requestedCellCss));
    const rows = Math.max(1, Math.round((columns * cssHeight) / cssWidth));
    const backingWidth = Math.max(columns, Math.round(cssWidth * dpr));
    const backingHeight = Math.max(rows, Math.round(cssHeight * dpr));

    // Centered "cover" crop of Background.jpg for the current viewport.
    const sourceWidth = backgroundImage.naturalWidth;
    const sourceHeight = backgroundImage.naturalHeight;
    const viewAspect = cssWidth / cssHeight;
    const sourceAspect = sourceWidth / sourceHeight;
    let sx = 0;
    let sy = 0;
    let sw = sourceWidth;
    let sh = sourceHeight;

    if (sourceAspect > viewAspect) {
      sw = sourceHeight * viewAspect;
      sx = (sourceWidth - sw) / 2;
    } else {
      sh = sourceWidth / viewAspect;
      sy = (sourceHeight - sh) / 2;
    }

    fillSample(backgroundImage, sx, sy, sw, sh, columns, rows);

    if (backdrop.width !== backingWidth) backdrop.width = backingWidth;
    if (backdrop.height !== backingHeight) backdrop.height = backingHeight;

    bgCtx.imageSmoothingEnabled = false;
    bgCtx.globalAlpha = 1;
    bgCtx.globalCompositeOperation = "source-over";
    bgCtx.drawImage(
      sampleCanvas,
      0,
      0,
      columns,
      rows,
      0,
      0,
      backingWidth,
      backingHeight
    );

    const gap = Math.max(1, Math.round(dpr * SETTINGS.gapCss));
    const halfGap = Math.floor(gap / 2);
    bgCtx.fillStyle = `rgba(0, 0, 0, ${clamp(SETTINGS.backgroundSeamStrength, 0, 1)})`;

    for (let col = 1; col < columns; col += 1) {
      const x = Math.round((col * backingWidth) / columns) - halfGap;
      bgCtx.fillRect(x, 0, gap, backingHeight);
    }

    for (let row = 1; row < rows; row += 1) {
      const y = Math.round((row * backingHeight) / rows) - halfGap;
      bgCtx.fillRect(0, y, backingWidth, gap);
    }

    backdrop.dataset.columns = String(columns);
    backdrop.dataset.rows = String(rows);
    backdrop.dataset.cellCss = (cssWidth / columns).toFixed(2);
  }

 
  function applySeams(
    targetCtx,
    dpr,
    backingWidth,
    backingHeight,
    columns,
    rows,
    strength
  ) {
    const gap = Math.max(1, Math.round(dpr * SETTINGS.gapCss));
    const halfGap = Math.floor(gap / 2);

    if (seamCanvas.width !== backingWidth) seamCanvas.width = backingWidth;
    if (seamCanvas.height !== backingHeight) seamCanvas.height = backingHeight;
    seamCtx.clearRect(0, 0, backingWidth, backingHeight);
    seamCtx.fillStyle = `rgba(0, 0, 0, ${clamp(strength, 0, 1)})`;

    for (let col = 1; col < columns; col += 1) {
      const x = Math.round((col * backingWidth) / columns) - halfGap;
      seamCtx.fillRect(x, 0, gap, backingHeight);
    }

    for (let row = 1; row < rows; row += 1) {
      const y = Math.round((row * backingHeight) / rows) - halfGap;
      seamCtx.fillRect(0, y, backingWidth, gap);
    }

    targetCtx.globalCompositeOperation = "source-atop";
    targetCtx.drawImage(seamCanvas, 0, 0);
    targetCtx.globalCompositeOperation = "source-over";
  }

  
  function drawMosaic(source, sx, sy, sw, sh, target, targetCtx, dpr, layout, seamStrength) {
    const { cssWidth, cssHeight, columns, rows } = layout;
    const backingWidth = Math.max(columns, Math.round(cssWidth * dpr));
    const backingHeight = Math.max(rows, Math.round(cssHeight * dpr));

    fillSample(source, sx, sy, sw, sh, columns, rows);

    if (target.width !== backingWidth) target.width = backingWidth;
    if (target.height !== backingHeight) target.height = backingHeight;

    targetCtx.imageSmoothingEnabled = false;
    targetCtx.globalAlpha = 1;
    targetCtx.globalCompositeOperation = "source-over";
    targetCtx.clearRect(0, 0, backingWidth, backingHeight);
    targetCtx.drawImage(
      sampleCanvas,
      0,
      0,
      columns,
      rows,
      0,
      0,
      backingWidth,
      backingHeight
    );

    applySeams(targetCtx, dpr, backingWidth, backingHeight, columns, rows, seamStrength);

    target.dataset.columns = String(columns);
    target.dataset.rows = String(rows);
    target.dataset.cells = String(columns * rows);
    target.dataset.tiles = String(columns * rows);
    target.dataset.cellCss = (cssWidth / columns).toFixed(2);
  }

  function renderSubjects(dpr, layout) {
    drawMosaic(
      cutout,
      0,
      0,
      cutout.naturalWidth,
      cutout.naturalHeight,
      canvas,
      ctx,
      dpr,
      layout,
      SETTINGS.seamStrength
    );
  }

  function renderJar(dpr, layout) {
    drawMosaic(
      jarBaseImage,
      0,
      0,
      jarBaseImage.width,
      jarBaseImage.height,
      jarCanvas,
      jarCtx,
      dpr,
      layout,
      SETTINGS.jarSeamStrength
    );
  }

  function renderFishSprites(dpr, layout) {
    for (const fish of fishAssets) {
      const cssWidth = (layout.cssWidth * fish.width) / jarImage.naturalWidth;
      const cssHeight = (layout.cssHeight * fish.height) / jarImage.naturalHeight;
      const columns = Math.max(1, Math.round(cssWidth / layout.cellCss));
      const rows = Math.max(1, Math.round((columns * cssHeight) / cssWidth));
      const spriteLayout = { cssWidth, cssHeight, columns, rows };

      fish.bodyCanvas = document.createElement("canvas");
      fish.bodyCtx = fish.bodyCanvas.getContext("2d", { alpha: true });
      drawMosaic(
        fish.body,
        0,
        0,
        fish.width,
        fish.height,
        fish.bodyCanvas,
        fish.bodyCtx,
        dpr,
        spriteLayout,
        SETTINGS.jarSeamStrength
      );
      applyFishPixelOutline(fish.bodyCanvas, columns, rows, dpr);
      fish.bodyGlow = createPixelGlowCanvas(
        fish.bodyCanvas,
        columns,
        rows,
        dpr
      );

      fish.tailCanvas = document.createElement("canvas");
      fish.tailCtx = fish.tailCanvas.getContext("2d", { alpha: true });
      drawMosaic(
        fish.tail,
        0,
        0,
        fish.width,
        fish.height,
        fish.tailCanvas,
        fish.tailCtx,
        dpr,
        spriteLayout,
        SETTINGS.jarSeamStrength
      );
      applyFishPixelOutline(fish.tailCanvas, columns, rows, dpr);
      fish.tailGlow = createPixelGlowCanvas(
        fish.tailCanvas,
        columns,
        rows,
        dpr
      );
    }

    const backingWidth = Math.max(layout.columns, Math.round(layout.cssWidth * dpr));
    const backingHeight = Math.max(layout.rows, Math.round(layout.cssHeight * dpr));
    fishCanvas.width = backingWidth;
    fishCanvas.height = backingHeight;
    fishCtx.imageSmoothingEnabled = false;
  }

  function getFishXBounds(y, halfWidth, halfHeight) {
    const interiorAt = (positionY) => {
      const normalizedY = (positionY - 0.56) / 0.49;
      return 0.47 * Math.sqrt(Math.max(0, 1 - normalizedY * normalizedY));
    };
    const halfInterior = Math.min(interiorAt(y - halfHeight), interiorAt(y + halfHeight));
    const margin = halfWidth + 0.07;
    return {
      min: Math.min(0.5, 0.5 - halfInterior + margin),
      max: Math.max(0.5, 0.5 + halfInterior - margin),
    };
  }

  function chooseFishTarget(fish, otherFish) {
    const minY = 0.33 + fish.height / (jarImage.naturalHeight * 2);
    const maxY = 0.78 - fish.height / (jarImage.naturalHeight * 2);
    let targetY = minY + Math.random() * (maxY - minY);
    const halfWidth = fish.width / (jarImage.naturalWidth * 2);
    const halfHeight = fish.height / (jarImage.naturalHeight * 2);
    const xBounds = getFishXBounds(targetY, halfWidth, halfHeight);
    let targetX = xBounds.min + Math.random() * (xBounds.max - xBounds.min);

    if (otherFish && Math.random() < 0.25) {
      const otherOffset = Math.random() < 0.5 ? -0.21 : 0.21;
      targetY = clamp(otherFish.y + otherOffset, minY, maxY);
      const nearBounds = getFishXBounds(targetY, halfWidth, halfHeight);
      targetX = clamp(
        otherFish.x + (Math.random() - 0.5) * 0.08,
        nearBounds.min,
        nearBounds.max
      );
    }

    fish.targetX = targetX;
    fish.targetY = targetY;
    fish.targetTime = 4 + Math.random() * 5;
    fish.pause = Math.random() < 0.22 ? 0.7 + Math.random() * 1.1 : 0;
  }

  function startFishAnimation() {
    swimmingFish = fishAssets.map((fish) => ({
      ...fish,
      x: fish.initialX,
      y: fish.initialY,
      vx: fish.baseFacing * 0.012,
      vy: 0,
      facing: fish.baseFacing,
      speed: 0.032 + Math.random() * 0.028,
      phase: Math.random() * Math.PI * 2,
      targetX: fish.initialX,
      targetY: fish.initialY,
      targetTime: 0,
      pause: 0,
    }));

    for (const fish of swimmingFish) chooseFishTarget(fish);
    fishAnimationTime = 0;
    drawSwimmingFish();

    if (!reducedMotion.matches && !document.hidden) {
      fishAnimationId = requestAnimationFrame(updateSwimmingFish);
    }
  }

  function updateFishPosition(fish, otherFish, dt) {
    fish.targetTime -= dt;
    fish.pause = Math.max(0, fish.pause - dt);
    const dx = fish.targetX - fish.x;
    const dy = fish.targetY - fish.y;
    const distance = Math.hypot(dx, dy);
    if (fish.targetTime <= 0 || (distance < 0.018 && fish.pause <= 0)) {
      chooseFishTarget(fish, otherFish);
    }

    const targetDistance = Math.hypot(fish.targetX - fish.x, fish.targetY - fish.y);
    const desiredSpeed = fish.pause > 0 ? 0 : Math.min(fish.speed, targetDistance * 0.55);
    const desiredVx = targetDistance > 0 ? ((fish.targetX - fish.x) / targetDistance) * desiredSpeed : 0;
    const desiredVy = targetDistance > 0 ? ((fish.targetY - fish.y) / targetDistance) * desiredSpeed : 0;
    const easing = Math.min(1, dt * 0.8);
    fish.vx += (desiredVx - fish.vx) * easing;
    fish.vy += (desiredVy - fish.vy) * easing;
    fish.x += fish.vx * dt;
    fish.y += fish.vy * dt;

    const halfWidth = fish.width / (jarImage.naturalWidth * 2);
    const halfHeight = fish.height / (jarImage.naturalHeight * 2);
    const minY = 0.33 + halfHeight;
    const maxY = 0.78 - halfHeight;
    if (fish.y < minY || fish.y > maxY) {
      fish.y = clamp(fish.y, minY, maxY);
      fish.vy *= -0.3;
    }

    const xBounds = getFishXBounds(fish.y, halfWidth, halfHeight);
    if (fish.x < xBounds.min || fish.x > xBounds.max) {
      fish.x = clamp(fish.x, xBounds.min, xBounds.max);
      fish.vx *= -0.3;
    }

    if (Math.abs(fish.vx) > 0.0025) fish.facing = Math.sign(fish.vx);
  }

  function updateSwimmingFish(timestamp) {
    fishAnimationId = null;
    if (!swimmingFish.length || document.hidden || reducedMotion.matches) return;

    const dt = fishAnimationTime
      ? clamp((timestamp - fishAnimationTime) / 1000, 0, 0.05)
      : 1 / 60;
    fishAnimationTime = timestamp;

    for (let i = 0; i < swimmingFish.length; i += 1) {
      const other = swimmingFish[(i + 1) % swimmingFish.length];
      updateFishPosition(swimmingFish[i], other, dt);
    }

    keepFishApart();
    drawSwimmingFish();
    fishAnimationId = requestAnimationFrame(updateSwimmingFish);
  }

  function keepFishApart() {
    if (swimmingFish.length < 2) return;
    const [first, second] = swimmingFish;
    const minX = ((first.width + second.width) / (jarImage.naturalWidth * 2)) * 0.94;
    const minY = ((first.height + second.height) / (jarImage.naturalHeight * 2)) * 0.72;
    const dx = second.x - first.x;
    const dy = second.y - first.y;
    const nx = dx / minX;
    const ny = dy / minY;
    const distance = Math.hypot(nx, ny);
    if (distance === 0 || distance >= 1.05) return;

    const force = (1.05 - distance) * 0.012;
    const pushX = (nx / distance) * force;
    const pushY = (ny / distance) * force;
    first.vx -= pushX;
    first.vy -= pushY;
    second.vx += pushX;
    second.vy += pushY;
  }

  function drawSwimmingFish() {
    fishCtx.clearRect(0, 0, fishCanvas.width, fishCanvas.height);
    fishCtx.imageSmoothingEnabled = false;
    const orderedFish = [...swimmingFish].sort((a, b) => a.y - b.y);

    for (const fish of orderedFish) {
      const width = fish.bodyCanvas.width;
      const height = fish.bodyCanvas.height;
      const centerX = fish.x * fishCanvas.width;
      const bob = Math.sin(fishAnimationTime * 0.0014 + fish.phase) * height * 0.025;
      const centerY = fish.y * fishCanvas.height + bob;
      const flip = fish.facing !== fish.baseFacing;
      const tailAngle = Math.sin(fishAnimationTime * 0.003 + fish.phase) * 0.16;
      const glowPulse = 0.9 + Math.sin(fishAnimationTime * 0.00065 + fish.phase) * 0.1;
      const pivotX = (-width / 2) + (fish.tail.pivotX / fish.width) * width;
      const pivotY = (-height / 2) + (fish.tail.pivotY / fish.height) * height;

      fishCtx.save();
      fishCtx.translate(centerX, centerY);
      fishCtx.rotate(clamp(fish.vy * 0.8, -0.06, 0.06));
      if (flip) fishCtx.scale(-1, 1);

      fishCtx.save();
      fishCtx.translate(pivotX, pivotY);
      fishCtx.rotate(tailAngle);
      fishCtx.translate(-pivotX, -pivotY);
      fishCtx.globalAlpha = glowPulse;
      fishCtx.drawImage(
        fish.tailGlow.canvas,
        -width / 2 - fish.tailGlow.offsetX,
        -height / 2 - fish.tailGlow.offsetY
      );
      fishCtx.globalAlpha = 1;
      fishCtx.drawImage(fish.tailCanvas, -width / 2, -height / 2);
      fishCtx.restore();

      fishCtx.globalAlpha = glowPulse;
      fishCtx.drawImage(
        fish.bodyGlow.canvas,
        -width / 2 - fish.bodyGlow.offsetX,
        -height / 2 - fish.bodyGlow.offsetY
      );
      fishCtx.globalAlpha = 1;
      fishCtx.drawImage(fish.bodyCanvas, -width / 2, -height / 2);
      fishCtx.restore();
    }
  }

  function stopFishAnimation() {
    if (fishAnimationId !== null) cancelAnimationFrame(fishAnimationId);
    fishAnimationId = null;
    swimmingFish = [];
    fishAnimationTime = 0;
    fishCtx.clearRect(0, 0, fishCanvas.width, fishCanvas.height);
  }

  /**
   * Build the title bitmap once from black glyphs with a transparent pixel
   * margin to preserve the existing letter spacing.
   */
  const titleSource = (() => {
    const letterGap = 1;
    const wordGap = 3;
    const pad = 1;
    const positions = [];
    let x = 0;

    for (const ch of TITLE_TEXT) {
      if (ch === " ") {
        x += wordGap + letterGap;
        continue;
      }
      const glyph = TITLE_FONT[ch];
      positions.push({ glyph, x });
      x += glyph[0].length + letterGap;
    }

    const columns = x - letterGap + pad * 2;
    const rows = 7 + pad * 2;
    const fill = new Map();

    for (const { glyph, x: gx } of positions) {
      for (let gy = 0; gy < glyph.length; gy += 1) {
        for (let gxx = 0; gxx < glyph[gy].length; gxx += 1) {
          if (glyph[gy][gxx] === "1") {
            fill.set(`${gx + gxx + pad},${gy + pad}`, TITLE_COLOR);
          }
        }
      }
    }

    const src = document.createElement("canvas");
    src.width = columns;
    src.height = rows;
    const sctx = src.getContext("2d");
    const image = sctx.createImageData(columns, rows);
    const data = image.data;

    const put = (cx, cy, rgb) => {
      if (cx < 0 || cy < 0 || cx >= columns || cy >= rows) return;
      const i = (cy * columns + cx) * 4;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = 255;
    };

    for (const [key, rgb] of fill) {
      const [fx, fy] = key.split(",").map(Number);
      put(fx, fy, rgb);
    }

    sctx.putImageData(image, 0, 0);
    return { canvas: src, columns, rows };
  })();

  function renderTitle(dpr) {
    const rect = titleWrap.getBoundingClientRect();
    const cssWidth = rect.width;
    const cssHeight = rect.height;
    if (cssWidth < 2 || cssHeight < 2) return;

    const { canvas: src, columns, rows } = titleSource;
    const backingWidth = Math.max(columns, Math.round(cssWidth * dpr));
    const backingHeight = Math.max(rows, Math.round(cssHeight * dpr));

    if (titleCanvas.width !== backingWidth) titleCanvas.width = backingWidth;
    if (titleCanvas.height !== backingHeight) titleCanvas.height = backingHeight;

    titleCtx.imageSmoothingEnabled = false;
    titleCtx.globalAlpha = 1;
    titleCtx.globalCompositeOperation = "source-over";
    titleCtx.clearRect(0, 0, backingWidth, backingHeight);
    titleCtx.drawImage(src, 0, 0, columns, rows, 0, 0, backingWidth, backingHeight);
    // Fractional-cell overlaps add weight without changing the title's grid or layout.
    const boldOffsetX = Math.max(1, Math.round((backingWidth / columns) * 0.14));
    const boldOffsetY = Math.max(1, Math.round((backingHeight / rows) * 0.14));
    titleCtx.drawImage(src, 0, 0, columns, rows, boldOffsetX, 0, backingWidth, backingHeight);
    titleCtx.drawImage(src, 0, 0, columns, rows, 0, boldOffsetY, backingWidth, backingHeight);

    applySeams(
      titleCtx,
      dpr,
      backingWidth,
      backingHeight,
      columns,
      rows,
      SETTINGS.titleSeamStrength
    );

    titleCanvas.dataset.columns = String(columns);
    titleCanvas.dataset.rows = String(rows);
    titleCanvas.dataset.cells = String(columns * rows);
    titleCanvas.dataset.tiles = String(columns * rows);
    titleCanvas.dataset.cellCss = (cssWidth / columns).toFixed(2);
  }

  function getSubjectLayout() {
    const rect = artwork.getBoundingClientRect();
    const cssWidth = rect.width;
    const cssHeight = rect.height;
    if (cssWidth < 2 || cssHeight < 2) return null;

    const columns = Math.round(
      clamp(cssWidth / SETTINGS.targetCellCss, SETTINGS.minColumns, SETTINGS.maxColumns)
    );
    const rows = Math.max(1, Math.round((columns * cssHeight) / cssWidth));
    return { cssWidth, cssHeight, columns, rows, cellCss: cssWidth / columns };
  }

  function getPrismLayout() {
    const rect = prismFigure.getBoundingClientRect();
    const cssWidth = rect.width;
    const cssHeight = rect.height;
    if (cssWidth < 2 || cssHeight < 2) return null;

    const columns = Math.round(
      clamp(
        cssWidth / SETTINGS.prismTargetCellCss,
        SETTINGS.prismMinColumns,
        SETTINGS.prismMaxColumns
      )
    );
    const rows = Math.max(1, Math.round((columns * cssHeight) / cssWidth));
    return { cssWidth, cssHeight, columns, rows, cellCss: cssWidth / columns };
  }

  function preparePrismReveal(layout) {
    const { columns, rows } = layout;
    const backingWidth = prismCanvas.width;
    const backingHeight = prismCanvas.height;
    const samples = sampleCtx.getImageData(0, 0, columns, rows).data;
    if (prismFullCanvas.width !== backingWidth) prismFullCanvas.width = backingWidth;
    if (prismFullCanvas.height !== backingHeight) prismFullCanvas.height = backingHeight;
    prismFullCtx.clearRect(0, 0, backingWidth, backingHeight);
    prismFullCtx.drawImage(prismCanvas, 0, 0);
    if (prismRaysCanvas.width !== backingWidth) prismRaysCanvas.width = backingWidth;
    if (prismRaysCanvas.height !== backingHeight) prismRaysCanvas.height = backingHeight;
    prismRaysCtx.imageSmoothingEnabled = false;
    prismRaysCtx.clearRect(0, 0, backingWidth, backingHeight);
    prismRayLayout = { backingWidth, backingHeight, columns, rows };
    prismRayCells = [];

    for (let row = 0; row < rows; row += 1) {
      const sourceY = 0.22 + ((row + 0.5) / rows) * 0.32;
      const prismProgress = (sourceY - 0.244) / (0.513 - 0.244);
      const rayStart = clamp(
        0.506 + (0.658 - 0.506) * prismProgress,
        0.506,
        0.658
      );

      for (let col = Math.floor(columns * rayStart); col < columns; col += 1) {
        const index = (row * columns + col) * 4;
        const red = samples[index];
        const green = samples[index + 1];
        const blue = samples[index + 2];
        const maximum = Math.max(red, green, blue);
        const minimum = Math.min(red, green, blue);
        if (samples[index + 3] <= 8 || maximum <= 30 || maximum - minimum <= 18) {
          continue;
        }

        const x = Math.round((col * backingWidth) / columns);
        const y = Math.round((row * backingHeight) / rows);
        const nextX = Math.round(((col + 1) * backingWidth) / columns);
        const nextY = Math.round(((row + 1) * backingHeight) / rows);
        prismCtx.clearRect(x, y, nextX - x, nextY - y);
        prismRayCells.push({
          x,
          y,
          width: nextX - x,
          height: nextY - y,
          progress: clamp(
            (col / columns - rayStart) / (1 - rayStart),
            0,
            1
          ),
        });
      }
    }
  }

  function drawPrismReveal(progress) {
    if (!prismRayLayout) return;
    const { backingWidth, backingHeight } = prismRayLayout;
    prismRaysCtx.clearRect(0, 0, backingWidth, backingHeight);
    prismRaysCtx.imageSmoothingEnabled = false;

    for (const cell of prismRayCells) {
      if (cell.progress > progress) continue;
      prismRaysCtx.drawImage(
        prismFullCanvas,
        cell.x,
        cell.y,
        cell.width,
        cell.height,
        cell.x,
        cell.y,
        cell.width,
        cell.height
      );
    }
  }

  function updatePrismReveal(timestamp) {
    prismRevealAnimationId = null;
    if (document.hidden || reducedMotion.matches || !prismRayLayout) return;

    if (!prismRevealStartTime) prismRevealStartTime = timestamp;
    const cycleDuration = PRISM_REVEAL_DURATION_MS + PRISM_REVEAL_HOLD_MS;
    const elapsed = (timestamp - prismRevealStartTime) % cycleDuration;
    const progress = Math.min(elapsed / PRISM_REVEAL_DURATION_MS, 1);
    drawPrismReveal(progress);
    prismRevealAnimationId = requestAnimationFrame(updatePrismReveal);
  }

  function stopPrismRevealAnimation() {
    if (prismRevealAnimationId !== null) cancelAnimationFrame(prismRevealAnimationId);
    prismRevealAnimationId = null;
    prismRevealStartTime = 0;
  }

  function startPrismRevealAnimation() {
    stopPrismRevealAnimation();
    if (!prismRayLayout) return;

    if (reducedMotion.matches) {
      drawPrismReveal(1);
    } else if (!document.hidden) {
      prismRevealAnimationId = requestAnimationFrame(updatePrismReveal);
    }
  }

  function getJarLayout() {
    const rect = jarFigure.getBoundingClientRect();
    const cssWidth = rect.width;
    const cssHeight = rect.height;
    if (cssWidth < 2 || cssHeight < 2) return null;

    const columns = Math.round(
      clamp(
        cssWidth / SETTINGS.jarTargetCellCss,
        SETTINGS.jarMinColumns,
        SETTINGS.jarMaxColumns
      )
    );
    const rows = Math.max(1, Math.round((columns * cssHeight) / cssWidth));
    return { cssWidth, cssHeight, columns, rows, cellCss: cssWidth / columns };
  }

  function preparePixelReveal() {
    const width = backdrop.width;
    const height = backdrop.height;
    const columns = Number(backdrop.dataset.columns);
    const rows = Number(backdrop.dataset.rows);
    const backdropRect = backdrop.getBoundingClientRect();
    if (width < 1 || height < 1 || columns < 1 || rows < 1) return false;

    pixelRevealCanvas.width = width;
    pixelRevealCanvas.height = height;
    pixelRevealSourceCanvas.width = width;
    pixelRevealSourceCanvas.height = height;
    pixelRevealWidth = width;
    pixelRevealHeight = height;
    pixelRevealSourceCtx.imageSmoothingEnabled = false;
    pixelRevealSourceCtx.drawImage(backdrop, 0, 0);
    pixelRevealCtx.imageSmoothingEnabled = false;
    pixelRevealCtx.drawImage(pixelRevealSourceCanvas, 0, 0);
    pixelGlowCanvas.width = width;
    pixelGlowCanvas.height = height;
    pixelGlowCtx.clearRect(0, 0, width, height);
    pixelRevealTargets = [];
    pixelRevealTiles = [];
    pixelRevealGlowTiles = [];

    const scaleX = width / backdropRect.width;
    const scaleY = height / backdropRect.height;
    const definitions = [
      { element: prismFigure, sources: [prismFullCanvas] },
      { element: artwork, sources: [canvas, fireCanvas] },
      { element: jarFigure, sources: [jarCanvas, fishCanvas] },
      { element: titleWrap, sources: [titleCanvas] },
    ];

    for (const definition of definitions) {
      const rect = definition.element.getBoundingClientRect();
      const maskWidth = definition.sources[0].width;
      const maskHeight = definition.sources[0].height;
      if (rect.width < 1 || rect.height < 1 || maskWidth < 1 || maskHeight < 1) {
        continue;
      }

      pixelRevealMaskCanvas.width = maskWidth;
      pixelRevealMaskCanvas.height = maskHeight;
      pixelRevealMaskCtx.clearRect(0, 0, maskWidth, maskHeight);
      pixelRevealMaskCtx.imageSmoothingEnabled = false;
      for (const source of definition.sources) {
        if (source.width > 0 && source.height > 0) {
          pixelRevealMaskCtx.drawImage(source, 0, 0, maskWidth, maskHeight);
        }
      }

      const maskData = pixelRevealMaskCtx.getImageData(0, 0, maskWidth, maskHeight).data;
      let hasOpaquePixels = false;
      for (let row = 0; row < maskHeight; row += 1) {
        for (let col = 0; col < maskWidth; col += 1) {
          if (maskData[(row * maskWidth + col) * 4 + 3] > 8) {
            hasOpaquePixels = true;
            break;
          }
        }
        if (hasOpaquePixels) break;
      }
      if (!hasOpaquePixels) continue;

      pixelRevealTargets.push({
        left: (rect.left - backdropRect.left) * scaleX,
        top: (rect.top - backdropRect.top) * scaleY,
        right: (rect.right - backdropRect.left) * scaleX,
        bottom: (rect.bottom - backdropRect.top) * scaleY,
        cssLeft: rect.left,
        cssTop: rect.top,
        cssWidth: rect.width,
        cssHeight: rect.height,
        maskWidth,
        maskHeight,
        maskData,
      });
    }

    if (!pixelRevealTargets.length) return false;
    const tileSequences = pixelRevealTargets.map(() => []);

    const cssScaleX = backdropRect.width / width;
    const cssScaleY = backdropRect.height / height;
    const sampleOffsets = [
      [0.5, 0.5],
      [0.25, 0.25],
      [0.75, 0.25],
      [0.25, 0.75],
      [0.75, 0.75],
    ];

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        const x = Math.round((col * width) / columns);
        const y = Math.round((row * height) / rows);
        const nextX = Math.round(((col + 1) * width) / columns);
        const nextY = Math.round(((row + 1) * height) / rows);
        const tileWidth = nextX - x;
        const tileHeight = nextY - y;
        let targetIndex = -1;
        let sampleX = 0;
        let sampleY = 0;

        for (const [offsetX, offsetY] of sampleOffsets) {
          const pointX = (x + tileWidth * offsetX) * cssScaleX + backdropRect.left;
          const pointY = (y + tileHeight * offsetY) * cssScaleY + backdropRect.top;
          const candidateIndex = pixelRevealTargets.findIndex((target) => {
            if (
              pointX < target.cssLeft ||
              pointX >= target.cssLeft + target.cssWidth ||
              pointY < target.cssTop ||
              pointY >= target.cssTop + target.cssHeight
            ) {
              return false;
            }
            const maskX = Math.floor(
              ((pointX - target.cssLeft) / target.cssWidth) * target.maskWidth
            );
            const maskY = Math.floor(
              ((pointY - target.cssTop) / target.cssHeight) * target.maskHeight
            );
            return target.maskData[(maskY * target.maskWidth + maskX) * 4 + 3] > 8;
          });
          if (candidateIndex >= 0) {
            targetIndex = candidateIndex;
            const target = pixelRevealTargets[targetIndex];
            sampleX = Math.min(
              target.maskWidth - 1,
              Math.max(
                0,
                Math.floor(((pointX - target.cssLeft) / target.cssWidth) * target.maskWidth)
              )
            );
            sampleY = Math.min(
              target.maskHeight - 1,
              Math.max(
                0,
                Math.floor(((pointY - target.cssTop) / target.cssHeight) * target.maskHeight)
              )
            );
            break;
          }
        }
        if (targetIndex < 0) continue;

        const target = pixelRevealTargets[targetIndex];
        const clipLeft = Math.max(x, Math.ceil(target.left));
        const clipTop = Math.max(y, Math.ceil(target.top));
        const clipRight = Math.min(nextX, Math.floor(target.right));
        const clipBottom = Math.min(nextY, Math.floor(target.bottom));
        if (clipRight <= clipLeft || clipBottom <= clipTop) continue;

        const colorIndex = (sampleY * target.maskWidth + sampleX) * 4;
        const tile = {
          width: tileWidth,
          height: tileHeight,
          clipLeft,
          clipTop,
          clipRight,
          clipBottom,
          color: [
            target.maskData[colorIndex],
            target.maskData[colorIndex + 1],
            target.maskData[colorIndex + 2],
          ],
          delay: 0,
          duration: PIXEL_APPEAR_DURATION_MS * (0.9 + Math.random() * 0.2),
          maskOpacity: 1,
        };
        pixelRevealTiles.push(tile);
        tileSequences[targetIndex].push(tile);
      }
    }

    for (const sequence of tileSequences) {
      for (let index = sequence.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [sequence[index], sequence[swapIndex]] = [sequence[swapIndex], sequence[index]];
      }

      const interval = PIXEL_REVEAL_SEQUENCE_MS / Math.max(1, sequence.length);
      sequence.forEach((tile, index) => {
        tile.delay = (index + Math.random() * 0.5) * interval;
      });
    }

    pixelRevealEndTime = PIXEL_REVEAL_DURATION_MS;
    pixelRevealTiles.sort((left, right) => left.delay - right.delay);
    for (const tile of pixelRevealTiles) {
      pixelRevealEndTime = Math.max(pixelRevealEndTime, tile.delay + tile.duration);
    }

    pixelRevealCanvas.style.display = "block";
    pixelGlowCanvas.style.display = "block";
    return true;
  }

  function finishPixelReveal() {
    if (pixelRevealAnimationId !== null) cancelAnimationFrame(pixelRevealAnimationId);
    pixelRevealAnimationId = null;
    pixelRevealActive = false;
    pixelRevealComplete = true;
    pixelRevealEndTime = PIXEL_REVEAL_DURATION_MS;
    pixelRevealTiles = [];
    pixelRevealActiveTiles = [];
    pixelRevealGlowTiles = [];
    pixelRevealNextTileIndex = 0;
    pixelRevealTargets = [];
    pixelRevealWidth = 0;
    pixelRevealHeight = 0;
    pixelRevealCanvas.style.display = "none";
    pixelGlowCanvas.style.display = "none";
    pixelRevealCanvas.width = 0;
    pixelRevealCanvas.height = 0;
    pixelGlowCanvas.width = 0;
    pixelGlowCanvas.height = 0;
    pixelRevealSourceCanvas.width = 0;
    pixelRevealSourceCanvas.height = 0;
    pixelRevealMaskCanvas.width = 0;
    pixelRevealMaskCanvas.height = 0;
    document.body.classList.remove("pixel-reveal-active");
  }

  function pixelRevealFrame(timestamp) {
    pixelRevealAnimationId = null;
    if (!pixelRevealActive || document.hidden) return;

    if (pixelRevealStartedAt === null) pixelRevealStartedAt = timestamp;
    const elapsedSinceStart = timestamp - pixelRevealStartedAt;
    if (elapsedSinceStart < PIXEL_REVEAL_INITIAL_DELAY_MS) {
      pixelRevealAnimationId = requestAnimationFrame(pixelRevealFrame);
      return;
    }

    const elapsed = elapsedSinceStart - PIXEL_REVEAL_INITIAL_DELAY_MS;
    if (
      elapsed >= pixelRevealEndTime &&
      pixelRevealNextTileIndex >= pixelRevealTiles.length &&
      pixelRevealActiveTiles.length === 0
    ) {
      finishPixelReveal();
      return;
    }

    for (const tile of pixelRevealGlowTiles) {
      const padding = Math.ceil(Math.min(tile.width, tile.height) * 0.6);
      pixelGlowCtx.clearRect(
        tile.clipLeft - padding,
        tile.clipTop - padding,
        tile.clipRight - tile.clipLeft + padding * 2,
        tile.clipBottom - tile.clipTop + padding * 2
      );
    }
    pixelRevealGlowTiles = [];
    while (
      pixelRevealNextTileIndex < pixelRevealTiles.length &&
      elapsed >= pixelRevealTiles[pixelRevealNextTileIndex].delay
    ) {
      pixelRevealActiveTiles.push(pixelRevealTiles[pixelRevealNextTileIndex]);
      pixelRevealNextTileIndex += 1;
    }

    pixelRevealCtx.globalCompositeOperation = "destination-out";
    for (let index = pixelRevealActiveTiles.length - 1; index >= 0; index -= 1) {
      const tile = pixelRevealActiveTiles[index];
      const progress = clamp((elapsed - tile.delay) / tile.duration, 0, 1);
      const easedProgress = progress * progress * (3 - 2 * progress);
      const nextOpacity = 1 - easedProgress;
      const removalAlpha = 1 - nextOpacity / tile.maskOpacity;
      pixelRevealCtx.globalAlpha = clamp(removalAlpha, 0, 1);
      pixelRevealCtx.fillRect(
        tile.clipLeft,
        tile.clipTop,
        tile.clipRight - tile.clipLeft,
        tile.clipBottom - tile.clipTop
      );
      tile.maskOpacity = nextOpacity;

      if (progress >= 1) {
        pixelRevealCtx.clearRect(
          tile.clipLeft,
          tile.clipTop,
          tile.clipRight - tile.clipLeft,
          tile.clipBottom - tile.clipTop
        );
        pixelRevealActiveTiles.splice(index, 1);
        continue;
      }

      const glowAlpha = 0.34 * Math.sin(Math.PI * progress);
      if (glowAlpha > 0) {
        pixelGlowCtx.fillStyle = `rgba(${tile.color[0]}, ${tile.color[1]}, ${tile.color[2]}, ${glowAlpha})`;
        pixelGlowCtx.shadowColor = pixelGlowCtx.fillStyle;
        pixelGlowCtx.shadowBlur = Math.min(tile.width, tile.height) * 0.24;
        pixelGlowCtx.fillRect(
          tile.clipLeft,
          tile.clipTop,
          tile.clipRight - tile.clipLeft,
          tile.clipBottom - tile.clipTop
        );
        pixelRevealGlowTiles.push(tile);
      }
    }
    pixelRevealCtx.globalAlpha = 1;
    pixelRevealCtx.globalCompositeOperation = "source-over";
    pixelGlowCtx.shadowBlur = 0;

    pixelRevealAnimationId = requestAnimationFrame(pixelRevealFrame);
  }

  function startPixelReveal() {
    if (pixelRevealComplete) return;
    if (reducedMotion.matches) {
      pixelRevealHasStarted = true;
      if (pixelRevealActive) finishPixelReveal();
      else pixelRevealComplete = true;
      return;
    }
    if (!pixelRevealHasStarted) {
      pixelRevealHasStarted = true;
      pixelRevealActive = true;
      document.body.classList.add("pixel-reveal-active");
    }
    if (!pixelRevealActive) return;
    if (!preparePixelReveal()) {
      finishPixelReveal();
      return;
    }
    if (pixelRevealAnimationId === null && !document.hidden) {
      pixelRevealAnimationId = requestAnimationFrame(pixelRevealFrame);
    }
  }

  function render() {
    if (!imagesReady) return;
    // Stop fire animation before re-rendering
    stopPixelFire();
    stopFishAnimation();
    stopPrismRevealAnimation();
    const subject = getSubjectLayout();
    if (!subject) return;

    const dpr = clamp(window.devicePixelRatio || 1, 1, 4);
    // On small screens the foreground grid reaches its minimum column count
    // and gets finer; let the wall grid follow so it stays slightly subtler.
    const backdropCellCss = Math.min(
      SETTINGS.backgroundCellCss,
      subject.cellCss * SETTINGS.backgroundCellRatio
    );

    renderBackdrop(dpr, backdropCellCss);
    renderSubjects(dpr, subject);

    startPixelFire(dpr, subject);

    const prism = getPrismLayout();
    if (prism && prismSource) {
      drawMosaic(
        prismSource,
        0,
        prismSource.height * 0.22,
        prismSource.width,
        prismSource.height * 0.32,
        prismCanvas,
        prismCtx,
        dpr,
        prism,
        SETTINGS.prismSeamStrength
      );
      preparePrismReveal(prism);
      startPrismRevealAnimation();
    } else {
      prismRaysCtx.clearRect(0, 0, prismRaysCanvas.width, prismRaysCanvas.height);
      prismRayCells = [];
      prismRayLayout = null;
    }

    const jarLayout = getJarLayout();
    if (jarLayout) {
      renderJar(dpr, jarLayout);
      renderFishSprites(dpr, jarLayout);
      startFishAnimation();
    }

    renderTitle(dpr);

    startPixelReveal();
    document.body.classList.add("is-ready");
  }

  function scheduleRender(delay = 90) {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeTimer = 0;
      render();
    }, delay);
  }

  function watchPixelRatio() {
    if (dprQuery) dprQuery.removeEventListener("change", handleDprChange);
    dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    dprQuery.addEventListener("change", handleDprChange, { once: true });
  }

  function handleDprChange() {
    watchPixelRatio();
    scheduleRender(0);
  }

  reducedMotion.addEventListener("change", () => {
    scheduleRender(0);
  });

  window.addEventListener("resize", () => scheduleRender(), { passive: true });
  window.addEventListener("orientationchange", () => scheduleRender(0));

  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(() => scheduleRender());
    observer.observe(artwork);
    observer.observe(prismFigure);
    observer.observe(titleWrap);
    observer.observe(jarFigure);
  }

  function waitForLoad(image, label) {
    return new Promise((resolve, reject) => {
      if (image.complete) {
        if (image.naturalWidth > 0) resolve();
        else reject(new Error(`${label} did not load`));
        return;
      }

      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", () => reject(new Error(`${label} did not load`)), {
        once: true,
      });
    });
  }

  async function decodeImage(image, label) {
    if (typeof image.decode === "function") {
      try {
        await image.decode();
        return;
      } catch (decodeError) {
        // Some browsers reject decode() for cached or file:// images even
        // when the bitmap is usable. Fall back to the load event.
        if (image.complete && image.naturalWidth > 0) return;
      }
    }
    await waitForLoad(image, label);
  }

  const FIRE_SOURCE_ZONES = [
    { id: "head", x0: 0.55, x1: 0.84, y0: 0.015, y1: 0.205, rate: 0.1 },
    { id: "torso", x0: 0.81, x1: 1, y0: 0.19, y1: 0.46, rate: 0.1 },
    { id: "thigh", x0: 0.79, x1: 0.94, y0: 0.57, y1: 0.71, rate: 0.09 },
    { id: "leg", x0: 0.89, x1: 1, y0: 0.75, y1: 0.91, rate: 0.09 },
  ];

  function isFireColour(data, index) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    return (
      data[index + 3] > 48 &&
      r > 145 &&
      g > 28 &&
      r > g * 1.12 &&
      r - b > 42 &&
      b < 165
    );
  }

  function makeFireGlowCells(warmCells, warmSet, pixels, columns, rows, minRow, maxRow) {
    const glowByCell = new Map();
    const verticalSpan = Math.max(1, maxRow - minRow);

    for (const cell of warmCells) {
      const sourceIndex = (cell.row * columns + cell.col) * 4;
      const heat = clamp((pixels[sourceIndex + 1] + pixels[sourceIndex + 2] * 0.7) / 235, 0, 1);
      const tipFactor = 1 + (1 - clamp((cell.row - minRow) / verticalSpan, 0, 1)) * 0.3;
      const green = Math.round(112 + heat * 88);

      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const x = cell.col + dx;
          const y = cell.row + dy;
          const distance = Math.max(Math.abs(dx), Math.abs(dy));
          if (
            distance === 0 ||
            distance > 2 ||
            x < 0 ||
            x >= columns ||
            y < 0 ||
            y >= rows
          ) {
            continue;
          }

          const key = y * columns + x;
          if (warmSet.has(key)) continue;
          const alpha = (distance === 1 ? 0.12 : 0.055) * (0.65 + heat * 0.35) * tipFactor;
          const glow = glowByCell.get(key) || { col: x, row: y, green, alpha: 0 };
          glow.alpha = Math.min(0.24, 1 - (1 - glow.alpha) * (1 - alpha));
          glow.green = Math.round((glow.green + green) / 2);
          glowByCell.set(key, glow);
        }
      }
    }

    return [...glowByCell.values()];
  }

  function startPixelFire(dpr, layout) {
    if (reducedMotion.matches) return;

    const { columns, rows, cssWidth, cssHeight } = layout;
    const image = sampleCtx.getImageData(0, 0, columns, rows);
    const pixels = image.data;
    const zones = [];

    for (const sourceZone of FIRE_SOURCE_ZONES) {
      const zoneBounds = {
        minCol: Math.floor(sourceZone.x0 * columns),
        maxCol: Math.min(columns - 1, Math.ceil(sourceZone.x1 * columns)),
        minRow: Math.floor(sourceZone.y0 * rows),
        maxRow: Math.min(rows - 1, Math.ceil(sourceZone.y1 * rows)),
      };
      let minCol = columns;
      let maxCol = -1;
      let minRow = rows;
      let maxRow = -1;
      const warmCells = [];
      const warmSet = new Set();

      for (let row = zoneBounds.minRow; row <= zoneBounds.maxRow; row += 1) {
        for (let col = zoneBounds.minCol; col <= zoneBounds.maxCol; col += 1) {
          const index = (row * columns + col) * 4;
          if (!isFireColour(pixels, index)) continue;

          warmCells.push({ col, row });
          warmSet.add(row * columns + col);
          minCol = Math.min(minCol, col);
          maxCol = Math.max(maxCol, col);
          minRow = Math.min(minRow, row);
          maxRow = Math.max(maxRow, row);
        }
      }

      if (maxCol < minCol) continue;

      const edgeCells = [];
      for (const cell of warmCells) {
        const has = (col, row) => warmSet.has(row * columns + col);
        const up = has(cell.col, cell.row - 1);
        const down = has(cell.col, cell.row + 1);
        const left = has(cell.col - 1, cell.row);
        const right = has(cell.col + 1, cell.row);
        let neighbors = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx !== 0 || dy !== 0) {
              if (has(cell.col + dx, cell.row + dy)) neighbors += 1;
            }
          }
        }

        const tip = !up && down;
        const outerSide = (!left && right) || (left && !right);
        if (tip || outerSide || (!down && (left || right) && neighbors <= 5)) {
          const direction = !left && right ? -1 : right && !left ? 1 : 0;
          edgeCells.push({ ...cell, direction, tip });
        }
      }

      if (!edgeCells.length) continue;

      zones.push({
        id: sourceZone.id,
        minCol: Math.max(0, minCol - 2),
        maxCol: Math.min(columns - 1, maxCol + 2),
        minRow: Math.max(0, minRow - 3),
        maxRow: Math.min(rows - 1, maxRow + 2),
        edgeCells,
        glowCells: makeFireGlowCells(
          warmCells,
          warmSet,
          pixels,
          columns,
          rows,
          minRow,
          maxRow
        ),
        glowPhase: Math.random() * Math.PI * 2,
        spawnRate: clamp(edgeCells.length * sourceZone.rate * 1.55, 1.1, 3.6),
        spawnRemainder: 0,
      });
    }

    if (!zones.length) return;

    const backingWidth = Math.max(columns, Math.round(cssWidth * dpr));
    const backingHeight = Math.max(rows, Math.round(cssHeight * dpr));

    fireCanvas.width = backingWidth;
    fireCanvas.height = backingHeight;
    fireRegions = zones.map((zone) => ({
      ...zone,
      cellWidth: backingWidth / columns,
      cellHeight: backingHeight / rows,
      particles: [],
    }));

    for (const zone of fireRegions) {
      const initialCount = clamp(Math.round(zone.edgeCells.length * 0.24), 4, 10);
      for (let i = 0; i < initialCount; i += 1) {
        zone.particles.push(createPixelFireParticle(zone));
      }
    }

    lastFireTimestamp = 0;
    fireRAFId = requestAnimationFrame(pixelFireFrame);
  }

  function createPixelFireParticle(zone) {
    const anchor = zone.edgeCells[Math.floor(Math.random() * zone.edgeCells.length)];
    const life = 2.8 + Math.random() * 1.4;
    const direction = anchor.direction || (Math.random() < 0.5 ? -1 : 1);
    return {
      x: anchor.col + direction * (anchor.tip ? 0 : 0.45),
      y: anchor.row - (anchor.tip ? 0.35 : 0),
      age: 0,
      life,
      speed: 0.6 + Math.random() * 0.65,
      drift: direction * (0.16 + Math.random() * 0.32),
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.45 + Math.random() * 0.65,
      baseWidth: 1,
      maxWidth: 2 + Math.floor(Math.random() * 2),
      baseHeight: 1,
      maxHeight: 2 + Math.floor(Math.random() * 3),
      seed: Math.random() * 100,
    };
  }

  function updatePixelFire(dt) {
    for (const zone of fireRegions) {
      for (let i = zone.particles.length - 1; i >= 0; i -= 1) {
        const particle = zone.particles[i];
        particle.age += dt;
        particle.x +=
          (particle.drift +
            Math.sin(particle.sway + particle.age * particle.swaySpeed) * 0.22) *
          dt;
        particle.y -= particle.speed * dt * 0.72;
        if (
          particle.age >= particle.life ||
          particle.y < zone.minRow - particle.maxHeight ||
          particle.x < zone.minCol - particle.maxWidth ||
          particle.x > zone.maxCol + particle.maxWidth
        ) {
          zone.particles.splice(i, 1);
        }
      }

      zone.spawnRemainder += zone.spawnRate * dt;
      while (zone.spawnRemainder >= 1) {
        zone.particles.push(createPixelFireParticle(zone));
        zone.spawnRemainder -= 1;
      }
    }
  }

  function mixFireColour(from, to, amount) {
    return `rgb(${Math.round(from[0] + (to[0] - from[0]) * amount)}, ${Math.round(
      from[1] + (to[1] - from[1]) * amount
    )}, ${Math.round(from[2] + (to[2] - from[2]) * amount)})`;
  }

  function fireColour(heightRatio, edgeRatio, ageRatio) {
    const palette = [
      [192, 16, 3],
      [228, 34, 3],
      [255, 72, 3],
      [255, 126, 5],
      [255, 184, 9],
      [255, 228, 48],
    ];
    const heat = clamp(heightRatio * 0.78 + (1 - edgeRatio) * 0.22 - ageRatio * 0.1, 0, 0.999);
    const position = heat * (palette.length - 1);
    const index = Math.floor(position);
    return mixFireColour(palette[index], palette[index + 1], position - index);
  }

  function drawPixelFireParticle(zone, particle) {
    const lifeRatio = particle.age / particle.life;
    const growth = Math.sin(lifeRatio * Math.PI);
    const width = Math.max(1, Math.round(particle.baseWidth + growth * (particle.maxWidth - particle.baseWidth)));
    const height = Math.max(1, Math.round(particle.baseHeight + growth * (particle.maxHeight - particle.baseHeight)));
    const bottom = Math.round(particle.y);
    const cellW = zone.cellWidth;
    const cellH = zone.cellHeight;
    const gap = Math.max(1, Math.round((window.devicePixelRatio || 1) * SETTINGS.gapCss));
    const inset = gap / 2;
    const alpha = clamp((1 - lifeRatio) * 2.2, 0, 1);

    for (let dy = 0; dy < height; dy += 1) {
      const vertical = height <= 1 ? 1 : dy / (height - 1);
      const rowWidth = dy === 0
        ? Math.max(1, Math.round(width * 0.45))
        : Math.max(1, Math.round(width * (0.62 + vertical * 0.38)));
      const rowLeft = Math.round(particle.x - rowWidth / 2);
      const row = bottom - dy;
      if (row < zone.minRow || row > zone.maxRow) continue;

      for (let dx = 0; dx < rowWidth; dx += 1) {
        const col = rowLeft + dx;
        if (col < zone.minCol || col > zone.maxCol) continue;
        const edgeRatio = Math.abs(dx - (rowWidth - 1) / 2) / Math.max(1, rowWidth / 2);
        const jitter = Math.sin(particle.seed + dy * 2.7 + dx * 1.9) * 0.1;
        fireCtx.globalAlpha = alpha;
        fireCtx.fillStyle = fireColour(clamp(vertical + jitter, 0, 1), edgeRatio, lifeRatio);
        fireCtx.fillRect(
          col * cellW + inset,
          row * cellH + inset,
          Math.max(1, cellW - gap),
          Math.max(1, cellH - gap)
        );
      }
    }
  }

  function pixelFireFrame(timestamp) {
    fireRAFId = null;
    if (!fireRegions.length || document.hidden) return;

    const dt = lastFireTimestamp
      ? clamp((timestamp - lastFireTimestamp) / 1000, 0, 0.05)
      : 1 / 60;
    lastFireTimestamp = timestamp;
    updatePixelFire(dt);

    fireCtx.globalAlpha = 1;
    fireCtx.globalCompositeOperation = "source-over";
    for (const zone of fireRegions) {
      const cellW = zone.cellWidth;
      const cellH = zone.cellHeight;
      fireCtx.clearRect(
        zone.minCol * cellW,
        zone.minRow * cellH,
        (zone.maxCol - zone.minCol + 1) * cellW,
        (zone.maxRow - zone.minRow + 1) * cellH
      );
      fireCtx.save();
      fireCtx.beginPath();
      fireCtx.rect(
        zone.minCol * cellW,
        zone.minRow * cellH,
        (zone.maxCol - zone.minCol + 1) * cellW,
        (zone.maxRow - zone.minRow + 1) * cellH
      );
      fireCtx.clip();
      const glowPulse = 0.9 + Math.sin(timestamp * 0.00072 + zone.glowPhase) * 0.1;
      const glowGap = Math.max(1, Math.round((window.devicePixelRatio || 1) * SETTINGS.gapCss));
      const glowInset = glowGap / 2;
      for (const cell of zone.glowCells) {
        fireCtx.fillStyle = `rgba(255, ${Math.min(224, cell.green + 18)}, 18, ${cell.alpha * glowPulse})`;
        fireCtx.fillRect(
          cell.col * cellW + glowInset,
          cell.row * cellH + glowInset,
          Math.max(1, cellW - glowGap),
          Math.max(1, cellH - glowGap)
        );
      }

      for (const particle of zone.particles) {
        drawPixelFireParticle(zone, particle);
      }
      fireCtx.restore();
    }

    fireRAFId = requestAnimationFrame(pixelFireFrame);
  }

  function stopPixelFire() {
    if (fireRAFId !== null) cancelAnimationFrame(fireRAFId);
    fireRAFId = null;
    fireRegions = [];
    fireCtx.clearRect(0, 0, fireCanvas.width, fireCanvas.height);
    lastFireTimestamp = 0;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (pixelRevealAnimationId !== null) cancelAnimationFrame(pixelRevealAnimationId);
      pixelRevealAnimationId = null;
      pixelRevealPausedAt = performance.now();
      if (fireRAFId !== null) cancelAnimationFrame(fireRAFId);
      fireRAFId = null;
      lastFireTimestamp = 0;
      if (fishAnimationId !== null) cancelAnimationFrame(fishAnimationId);
      fishAnimationId = null;
      fishAnimationTime = 0;
      stopPrismRevealAnimation();
    } else if (!reducedMotion.matches) {
      if (fireRegions.length && fireRAFId === null) {
        fireRAFId = requestAnimationFrame(pixelFireFrame);
      }
      if (swimmingFish.length && !reducedMotion.matches && fishAnimationId === null) {
        fishAnimationId = requestAnimationFrame(updateSwimmingFish);
      }
      if (prismRayLayout && prismRevealAnimationId === null) {
        prismRevealAnimationId = requestAnimationFrame(updatePrismReveal);
      }
      if (pixelRevealActive) {
        if (pixelRevealPausedAt !== null && pixelRevealStartedAt !== null) {
          pixelRevealStartedAt += performance.now() - pixelRevealPausedAt;
        }
        pixelRevealPausedAt = null;
        pixelRevealAnimationId = requestAnimationFrame(pixelRevealFrame);
      }
    }
  });

  async function start() {
    backgroundImage.src = "Background.jpg";
    prismImage.src = "Prism.jpg";
    cutout.src = "Album-cutout.png";
    jarImage.src = "Fish-jar.png";

    try {
      await Promise.all([
        decodeImage(backgroundImage, "Background.jpg"),
        decodeImage(prismImage, "Prism.jpg"),
        decodeImage(cutout, "Album-cutout.png"),
        decodeImage(jarImage, "Fish-jar.png"),
      ]);
    } catch (error) {
      console.error("Could not load the artwork images", error);
      return;
    }

    prismSource = makePrismTransparent(prismImage);
    const fishLayers = createFishAssets(jarImage);
    jarBaseImage = fishLayers.base;
    fishAssets = fishLayers.fish;
    imagesReady = true;
    watchPixelRatio();
    render();
  }

  start();
})();
