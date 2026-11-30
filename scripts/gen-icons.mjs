// PWA のアイコン、favicon（SVG）、共有用の画像（OGP）を生成する。絵柄は外部ライブラリを使わず、図形の距離関数で描いて PNG に書き出す。
// 共有用の画像の文字だけは、Playwright の Chromium でアプリと同じ書体（Google Fonts。通信が必要）を使って描く。
// 絵柄：白地に藍の ◎（塗った丸と外側の輪。docs/05-surface.md 11章）。食べなかった日と運動した日がそろった日の印。
// 食事や便を連想させない抽象的な絵柄にする。マスカブル（端を切り取られる）でも収まるよう、中央 72% に収める。
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const INK = hex("#23201d");
const INDIGO = hex("#4f46e5");
const WHITE = [255, 255, 255];

// ---- 図形（100×100 の座標系）----
const circle = (cx, cy, r) => (px, py) => Math.hypot(px - cx, py - cy) - r;
// 輪（中心からの半径 R、太さ w）
const ring = (cx, cy, R, w) => (px, py) => Math.abs(Math.hypot(px - cx, py - cy) - R) - w / 2;

const DISC = { r: 22.2 };
const RING = { R: 33.3, w: 6.1 };

// 手前に重ねる順
const layers = [
  { sdf: circle(50, 50, DISC.r), color: INDIGO },
  { sdf: ring(50, 50, RING.R, RING.w), color: INDIGO },
];

function shade(px, py) {
  let [r, g, b] = WHITE;
  for (const l of layers) {
    const d = l.sdf(px, py);
    if (d >= 0) continue;
    [r, g, b] = l.color;
  }
  return [r, g, b];
}

// ---- PNG 書き出し ----
function crc32(buf) {
  let c,
    crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
// 幅 w・高さ h の画像に、一辺 art の絵柄を描く。左端は ox（既定は中央）、上下は中央。絵柄の外側は、端の色を延ばした地になる。
function image(w, h, art = Math.min(w, h), ox = (w - art) / 2) {
  const SS = 4; // 4×4 のスーパーサンプリング
  const oy = (h - art) / 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      let r = 0,
        g = 0,
        b = 0;
      for (let j = 0; j < SS; j++)
        for (let i = 0; i < SS; i++) {
          const [pr, pg, pb] = shade(((x - ox + (i + 0.5) / SS) / art) * 100, ((y - oy + (j + 0.5) / SS) / art) * 100);
          r += pr;
          g += pg;
          b += pb;
        }
      const o = y * (w * 3 + 1) + 1 + x * 3,
        n = SS * SS;
      raw[o] = Math.round(r / n);
      raw[o + 1] = Math.round(g / n);
      raw[o + 2] = Math.round(b / n);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const icon = (size) => image(size, size);

// ---- favicon（SVG）----
// 上の図形と同じ座標（100×100）で書く。
const rgb = (c) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
function favicon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="22" fill="#fff"/>
  <circle cx="50" cy="50" r="${DISC.r}" fill="${rgb(INDIGO)}"/>
  <circle cx="50" cy="50" r="${RING.R}" fill="none" stroke="${rgb(INDIGO)}" stroke-width="${RING.w}"/>
</svg>
`;
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", icon(192));
writeFileSync("public/icons/icon-512.png", icon(512));
writeFileSync("public/icons/apple-touch-icon.png", icon(180));
writeFileSync("public/favicon.svg", favicon());

// 共有用の画像（OGP、1200×630）。左に絵柄、右にアプリ名を置く。
// 絵柄は上と同じ描き方の PNG を背景に敷き、文字だけをブラウザーで重ねて撮る。
const OG_TEXT = "Habimaru";
const OG_FONT = "Nunito";
async function ogImage() {
  const { chromium } = await import("@playwright/test");
  const bgPng = image(1200, 630, 460, 80).toString("base64");
  const fontUrl = `https://fonts.googleapis.com/css2?family=${OG_FONT.replaceAll(" ", "+")}:wght@900&text=${encodeURIComponent(OG_TEXT)}`;
  const html = `<!doctype html><html lang="ja"><head><meta charset="UTF-8"><link rel="stylesheet" href="${fontUrl}"><style>
    html, body { margin: 0; }
    body { width: 1200px; height: 630px; background: url(data:image/png;base64,${bgPng}); }
    p { position: absolute; left: 560px; top: 0; margin: 0; line-height: 630px; white-space: nowrap;
      font: 900 112px/630px "${OG_FONT}"; letter-spacing: 0.01em; color: ${rgb(INK)}; }
  </style></head><body><p>${OG_TEXT}</p></body></html>`;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "networkidle" });
    // 書体を取得できなかったときは、代わりの書体で描かずに止める
    const loaded = await page.evaluate(
      async ([font, text]) => (await document.fonts.load(`900 112px "${font}"`, text)).length > 0,
      [OG_FONT, OG_TEXT],
    );
    if (!loaded) throw new Error(`書体「${OG_FONT}」を取得できませんでした（通信を確認してください）`);
    await page.screenshot({ path: "public/og-image.png" });
  } finally {
    await browser.close();
  }
}
await ogImage();
console.log("icons written to public/icons/, public/og-image.png, public/favicon.svg");
