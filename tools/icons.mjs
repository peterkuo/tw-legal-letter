// Generates 180, 192, and 512 PNG icons for tw-legal-letter:
// A warm-paper 20x10 letter grid silhouette on deep pine #345747 with a subtle vermilion seal.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function drawIcon(n) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const bg = 0x345747;
  const paper = 0xf5f3ec;
  const gridLine = 0xb95d4c;
  const ink = 0x2c382f;
  const seal = 0xc24938;

  // Sheet bounds (centered vertical document)
  const left = n * 0.22;
  const right = n * 0.78;
  const top = n * 0.14;
  const bottom = n * 0.86;
  const padX = n * 0.06;
  const gridTop = n * 0.31;
  const gridBottom = n * 0.74;
  const gridLeft = left + padX;
  const gridRight = right - padX;
  const stroke = Math.max(1.5, n * 0.012);

  for (let y = 0; y < n; y++) {
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0;
    for (let x = 0; x < n; x++) {
      let color = bg;
      const px = x + 0.5;
      const py = y + 0.5;

      if (px >= left && px <= right && py >= top && py <= bottom) {
        color = paper;
        // Header lines
        if (py >= top + n * 0.065 && py <= top + n * 0.065 + stroke * 1.4 &&
            px >= gridLeft && px <= gridLeft + (gridRight - gridLeft) * 0.55) {
          color = ink;
        } else if (py >= top + n * 0.11 && py <= top + n * 0.11 + stroke * 1.1 &&
            px >= gridLeft && px <= gridLeft + (gridRight - gridLeft) * 0.4) {
          color = ink;
        }

        // 5x4 representative grid block
        if (px >= gridLeft && px <= gridRight && py >= gridTop && py <= gridBottom) {
          const cols = 5;
          const rows = 4;
          const cw = (gridRight - gridLeft) / cols;
          const rh = (gridBottom - gridTop) / rows;
          const gx = (px - gridLeft) % cw;
          const gy = (py - gridTop) % rh;
          if (px <= gridLeft + stroke || px >= gridRight - stroke ||
              py <= gridTop + stroke || py >= gridBottom - stroke ||
              gx <= stroke * 0.85 || gy <= stroke * 0.85) {
            color = gridLine;
          }
        }

        // Traditional red seal square at bottom-right of sheet
        const sLeft = gridRight - n * 0.085;
        const sTop = gridBottom + n * 0.03;
        const sSize = n * 0.075;
        if (px >= sLeft && px <= sLeft + sSize && py >= sTop && py <= sTop + sSize) {
          color = seal;
        }
      }

      data.writeUIntBE(color, rowOff + 1 + x * 3, 3);
    }
  }

  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  writeFileSync('icons/app-' + n + '.png', drawIcon(n));
}
