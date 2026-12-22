import type { Level } from "#shared/types/domain";
import type { Victor } from "#shared/utils/victors";

// Editions belong to the game ID. A change to the list must not change the artwork.
const originals = [
  116174063, 4125776, 149290595, 112313819, 89496627, 49896559, 73667628,
  27690100, 87665224, 141320499, 114281093, 75206202, 76962930, 125317359,
  85133223, 90477539, 89414220, 81139702,
];
const inks = [
  "c92f16",
  "302d43",
  "096195",
  "d9c9ae",
  "e65a18",
  "aab9af",
  "db9c28",
  "8e2719",
  "453f69",
  "203b48",
  "c5d5db",
  "e77128",
  "a93329",
  "f2bc4b",
  "734539",
  "276861",
  "e5d7bd",
  "dd5a37",
];
export function edition(level: Level) {
  const key = level.ingameId || level.id;
  const first = originals.indexOf(key);
  const run =
    first < 0 ? 18 + ((key * 29 + Math.floor(key / 61) * 13) % 251) : first;
  const color =
    inks[(first < 0 ? key * 11 + Math.floor(key / 167) : first) % inks.length]!;
  return {
    run,
    tile: run % 9,
    src: run < 9 ? "/press/plates-01.webp" : "/press/plates-02.webp",
    ink: [0, 2, 4].map((i) => parseInt(color.slice(i, i + 2), 16) / 255),
    color: "#" + color,
  };
}

function sheet(w: number, h: number) {
  const cvs = document.createElement("canvas");
  cvs.width = w;
  cvs.height = h;
  const pen = cvs.getContext("2d");
  if (!pen) throw new Error("2D context unavailable");
  pen.textBaseline = "middle";
  return pen;
}
const font = (size: number, weight = 570) =>
  weight + " " + size + 'px "Wix Madefor Display", Arial, sans-serif';
const code = (level: Level) => String(level.localRank).padStart(3, "0");

export function numerals() {
  const c = sheet(6 * 128, 2 * 160);
  c.textAlign = "center";
  c.fillStyle = "#fff";
  for (let i = 0; i < 11; i++) {
    c.font = i === 10 ? font(94, 650) : font(135, 780);
    c.fillText(
      i === 10 ? "#" : String(i),
      64 + (i % 6) * 128,
      75 + 160 * Math.floor(i / 6),
      92,
    );
  }
  return c.canvas;
}

export function printCover(level: Level, image?: HTMLImageElement) {
  // Local source art can resolve finer detail than the 480px video thumbnails.
  const scaleFactor = image && image.naturalWidth >= 768 ? 1.5 : 1;
  const c = sheet(512 * scaleFactor, 288 * scaleFactor);
  c.scale(scaleFactor, scaleFactor);
  c.fillStyle = "#242324";
  c.fillRect(0, 0, 512, 288);
  if (image) {
    const w = image.naturalWidth,
      h = image.naturalHeight;
    const scale = Math.min(w / 512, h / 288);
    c.imageSmoothingQuality = "high";
    c.drawImage(
      image,
      (w - 512 * scale) * 0.5,
      (h - 288 * scale) * 0.5,
      512 * scale,
      288 * scale,
      0,
      0,
      512,
      288,
    );
  } else {
    // A screen-printed title is always available, also for private videos.
    c.strokeStyle = edition(level).color;
    c.lineWidth = 5;
    for (let j = 0; j < 20; j++) {
      c.beginPath();
      c.arc(j * 43 - 98, 132, 72 + 8 * Math.sin(j), 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = "#161414dd";
    c.fillRect(0, 84, 512, 109);
    c.font = font(70, 760);
    c.fillStyle = "#fcf5e8";
    c.textAlign = "center";
    c.fillText(level.name, 256, 141, 449);
  }
  return c.canvas;
}

export function ticket(level: Level) {
  const c = sheet(1024, 84);
  c.fillStyle = "white";
  c.font = font(48, 800);
  c.fillText(code(level), 22, 42, 110);
  c.fillRect(141, 16, 2, 52);
  c.font = font(48, 720);
  c.fillText(level.name, 164, 42, 565);
  c.textAlign = "right";
  c.font = font(32, 560);
  c.fillText(level.creator.trim(), 1004, 42, 240);
  return c.canvas;
}

export function booklet(level: Level, victors: Victor[]) {
  const c = sheet(896, 854);
  c.fillStyle = "#ede9df";
  c.fillRect(0, 0, 896, 854);
  const accent = edition(level).color;
  const black = "#171817";
  const line = (y: number, h = 1) => {
    c.fillStyle = black;
    c.fillRect(45, y, 806, h);
  };
  const text = (
    s: string,
    x: number,
    y: number,
    width: number,
    size: number,
    weight = 570,
    right = false,
  ) => {
    c.font = font(size, weight);
    c.fillStyle = black;
    c.textAlign = right ? "right" : "left";
    c.fillText(s, x, y, width);
  };
  c.fillStyle = accent;
  c.fillRect(0, 0, 896, 19);
  text("СПб    /    Демонлист", 45, 65, 544, 27, 760);
  text("№ " + code(level), 848, 65, 240, 28, 750, true);
  line(100, 3);
  text(level.name, 42, 163, 800, 86, 720);
  text(level.creator.trim(), 48, 237, 775, 32);
  text("Прохождения", 45, 330, 600, 35, 780);
  text(String(victors.length), 848, 330, 140, 34, 740, true);
  line(360, 2);
  if (!victors.length)
    text("Пока нет подтверждённых прохождений", 45, 412, 760, 30);
  victors.slice(0, 6).forEach((v, i) => {
    const y = 397 + i * 62;
    text(String(i + 1).padStart(2, "0"), 45, y, 56, 25, 530);
    text(v.name, 122, y, 385, 34, 730);
    if (v.isVerifier) {
      c.fillStyle = "#126045";
      c.font = font(23);
      c.fillText("Верификация", 508, y, 143);
    }
    text(
      v.achievedAt?.split("-").reverse().join(".") ?? "—",
      848,
      y,
      202,
      26,
      550,
      true,
    );
    line(y + 29);
  });
  line(753, 2);
  text(
    victors.length > 6
      ? "Ещё " + (victors.length - 6) + " на странице уровня"
      : "Санкт-Петербург   /   Ленинградская область",
    45,
    795,
    546,
    23,
    620,
  );
  if (level.ingameId)
    text("ID  " + level.ingameId, 848, 795, 254, 25, 650, true);
  return c.canvas;
}

// Fine marks from the mould and sparse hairline scratches, shared by every clear lid.
export function patina() {
  const c = sheet(1024, 1024);
  let seed = 413;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
  c.fillStyle = "black";
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 1024,
      y = rand() * 1024;
    const length = 2 + Math.pow(rand(), 3) * 64;
    const angle = rand() * 6.28;
    c.strokeStyle = "rgba(255,255,255," + (0.05 + rand() * 0.53) + ")";
    c.lineWidth = 0.25 + rand() * 0.9;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    c.stroke();
  }
  return c.canvas;
}
