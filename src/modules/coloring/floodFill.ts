/**
 * Fast, anti-aliased Scanline Flood-Fill for 800x600 coloring canvases (< 30ms on tablets).
 * Protects dark outline strokes so black line-art borders are never overwritten.
 */

function hexToRgb(hex: string): readonly [number, number, number] {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function getLuminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function scanlineFloodFill(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 44,
): boolean {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);

  if (sx < 0 || sy < 0 || sx >= width || sy >= height) {
    return false;
  }

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const totalPixels = width * height;

  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];

  // Protect dark outline pixels from being painted over
  const OUTLINE_LUMA_THRESHOLD = 115;
  if (getLuminance(sr, sg, sb) < OUTLINE_LUMA_THRESHOLD) {
    return false;
  }

  const [fr, fg, fb] = hexToRgb(fillHex);

  // Skip if tapped region already matches target fill color
  if (
    Math.abs(sr - fr) <= 8 &&
    Math.abs(sg - fg) <= 8 &&
    Math.abs(sb - fb) <= 8
  ) {
    return false;
  }

  const visited = new Uint8Array(totalPixels);
  const stackX = new Int32Array(totalPixels);
  const stackY = new Int32Array(totalPixels);
  let sp = 0;

  const matchesStart = (pixelIndex: number): boolean => {
    const i = pixelIndex * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    if (getLuminance(r, g, b) < OUTLINE_LUMA_THRESHOLD) {
      return false;
    }

    return (
      Math.abs(r - sr) <= tolerance &&
      Math.abs(g - sg) <= tolerance &&
      Math.abs(b - sb) <= tolerance
    );
  };

  stackX[sp] = sx;
  stackY[sp] = sy;
  sp += 1;

  while (sp > 0) {
    sp -= 1;
    const x = stackX[sp];
    const y = stackY[sp];
    const rowOffset = y * width;

    if (visited[rowOffset + x] || !matchesStart(rowOffset + x)) {
      continue;
    }

    let left = x;
    while (left > 0 && !visited[rowOffset + left - 1] && matchesStart(rowOffset + left - 1)) {
      left -= 1;
    }

    let right = x;
    while (
      right < width - 1 &&
      !visited[rowOffset + right + 1] &&
      matchesStart(rowOffset + right + 1)
    ) {
      right += 1;
    }

    let spanAbove = false;
    let spanBelow = false;

    for (let px = left; px <= right; px += 1) {
      const pIdx = rowOffset + px;
      visited[pIdx] = 1;
      const dIdx = pIdx * 4;
      data[dIdx] = fr;
      data[dIdx + 1] = fg;
      data[dIdx + 2] = fb;
      data[dIdx + 3] = 255;

      if (y > 0) {
        const upIdx = (y - 1) * width + px;
        const upMatch = !visited[upIdx] && matchesStart(upIdx);
        if (!spanAbove && upMatch) {
          stackX[sp] = px;
          stackY[sp] = y - 1;
          sp += 1;
          spanAbove = true;
        } else if (spanAbove && !upMatch) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const downIdx = (y + 1) * width + px;
        const downMatch = !visited[downIdx] && matchesStart(downIdx);
        if (!spanBelow && downMatch) {
          stackX[sp] = px;
          stackY[sp] = y + 1;
          sp += 1;
          spanBelow = true;
        } else if (spanBelow && !downMatch) {
          spanBelow = false;
        }
      }
    }
  }

  // Soft 1px anti-alias edge tint along outline borders so there is no white halo
  for (let y = 1; y < height - 1; y += 1) {
    const row = y * width;
    for (let x = 1; x < width - 1; x += 1) {
      const pIdx = row + x;
      if (!visited[pIdx]) continue;
      const neighbors = [pIdx - 1, pIdx + 1, pIdx - width, pIdx + width];
      for (const nIdx of neighbors) {
        if (visited[nIdx]) continue;
        const nd = nIdx * 4;
        const nr = data[nd];
        const ng = data[nd + 1];
        const nb = data[nd + 2];
        const luma = getLuminance(nr, ng, nb);
        if (luma >= OUTLINE_LUMA_THRESHOLD && luma < 235) {
          data[nd] = Math.round((nr + fr) * 0.5);
          data[nd + 1] = Math.round((ng + fg) * 0.5);
          data[nd + 2] = Math.round((nb + fb) * 0.5);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return true;
}
