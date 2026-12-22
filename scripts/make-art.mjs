// Generates original flat-vector demo artwork (SVG) for seeded chats, the Library and GPT icons.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
mkdirSync(join(root, "demo"), { recursive: true });
mkdirSync(join(root, "gpt"), { recursive: true });
const svg = (w, h, body, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`;
const grad = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const out = (p, s) => writeFileSync(join(root, p), s);

// ---------- demo scenes (1200x800) ----------
const W = 1200, H = 800;
function windows(x, y, cols, rows, w, h, gx, gy, fill) {
  let s = "";
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) s += `<rect x="${x + i * (w + gx)}" y="${y + j * (h + gy)}" width="${w}" height="${h}" rx="3" fill="${fill}"/>`;
  return s;
}
out("demo/lisbon-tram.svg", svg(W, H, `
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<circle cx="930" cy="170" r="70" fill="#ffe3a3" opacity=".9"/>
<path d="M0 470 L180 380 L330 450 L520 340 L700 440 L900 360 L1200 470 V800 H0Z" fill="#e8b48a"/>
<g><rect x="60" y="300" width="260" height="360" fill="#f4d7a8"/><rect x="320" y="340" width="220" height="320" fill="#e9a08a"/><rect x="780" y="280" width="250" height="380" fill="#f2c88f"/><rect x="1030" y="350" width="200" height="310" fill="#d98e7b"/>
${windows(90, 330, 4, 4, 38, 52, 18, 22, "#7a4b3a")}${windows(345, 370, 3, 3, 40, 56, 20, 26, "#6a3d34")}${windows(810, 310, 4, 4, 38, 52, 20, 24, "#7a4b3a")}</g>
<rect y="640" width="${W}" height="160" fill="#4b4a54"/><rect y="700" width="${W}" height="6" fill="#8d8b97"/><rect y="750" width="${W}" height="4" fill="#8d8b97"/>
<g transform="translate(330 430)"><rect width="540" height="210" rx="40" fill="#f6c21a"/><rect x="0" y="130" width="540" height="22" fill="#d99f00"/>
<rect x="30" y="34" width="110" height="80" rx="12" fill="#bfe3ff"/><rect x="160" y="34" width="110" height="80" rx="12" fill="#bfe3ff"/><rect x="290" y="34" width="110" height="80" rx="12" fill="#bfe3ff"/><rect x="420" y="34" width="90" height="80" rx="12" fill="#bfe3ff"/>
<rect x="215" y="-26" width="110" height="26" rx="8" fill="#555"/><rect x="262" y="-120" width="6" height="96" fill="#333"/>
<circle cx="110" cy="214" r="26" fill="#2c2c34"/><circle cx="430" cy="214" r="26" fill="#2c2c34"/><circle cx="110" cy="214" r="10" fill="#aaa"/><circle cx="430" cy="214" r="10" fill="#aaa"/></g>
<path d="M0 560 Q300 520 600 560 T1200 560" stroke="#333" stroke-width="4" fill="none" opacity=".5"/>`,
  grad("sky", "#ffd9a0", "#ffb98a")));
out("demo/lisbon-alfama.svg", svg(W, H, `
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<circle cx="200" cy="150" r="60" fill="#fff2c9"/>
<path d="M0 520 C200 420 380 470 600 380 S1000 360 1200 300 V800 H0Z" fill="#d9774f"/>
${[0, 1, 2, 3, 4, 5, 6].map(i => { const x = 40 + i * 165, y = 430 - (i % 3) * 38 - i * 6; const c = ["#f7e3c1", "#f1b98d", "#f9d7a8", "#e9c0a0"][i % 4]; return `<rect x="${x}" y="${y}" width="140" height="${330 - y + 200}" fill="${c}"/><path d="M${x - 8} ${y} L${x + 70} ${y - 46} L${x + 148} ${y}Z" fill="#c4553b"/>${windows(x + 20, y + 24, 3, 3, 24, 34, 12, 16, "#7a4b3a")}`; }).join("")}
<rect y="660" width="${W}" height="140" fill="#2f6f8f"/><path d="M0 700 Q150 680 300 700 T600 700 T900 700 T1200 700" stroke="#9fd3e6" stroke-width="4" fill="none"/><path d="M0 745 Q150 725 300 745 T600 745 T900 745 T1200 745" stroke="#9fd3e6" stroke-width="4" fill="none" opacity=".6"/>
<path d="M830 620 h200 l-30 36 h-140z" fill="#fff"/><rect x="928" y="520" width="4" height="100" fill="#444"/><path d="M932 524 L1000 610 H932z" fill="#f2f2f2"/>`,
  grad("sky", "#8fd0f0", "#ffe9c4")));
out("demo/lisbon-pasteis.svg", svg(W, H, `
<rect width="${W}" height="${H}" fill="#f4e9d6"/><rect y="560" width="${W}" height="240" fill="#c99a6b"/>
<ellipse cx="600" cy="560" rx="470" ry="150" fill="#fbfbf7"/><ellipse cx="600" cy="550" rx="430" ry="130" fill="#e9eef2"/>
${[[400, 520], [600, 480], [800, 520], [500, 590], [700, 590]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="78" ry="38" fill="#d49a4c"/><ellipse cx="${x}" cy="${y - 8}" rx="62" ry="28" fill="#f7d77a"/><circle cx="${x - 14}" cy="${y - 12}" r="12" fill="#b5651d" opacity=".75"/><circle cx="${x + 18}" cy="${y - 6}" r="9" fill="#b5651d" opacity=".7"/>`).join("")}
<rect x="930" y="380" width="170" height="190" rx="26" fill="#fff"/><rect x="945" y="395" width="140" height="70" rx="16" fill="#6b3f26"/><path d="M1100 430 q50 0 50 50 t-50 50" stroke="#fff" stroke-width="14" fill="none"/>
<path d="M980 330 q-20 -30 0 -60 M1015 330 q-20 -30 0 -60 M1050 330 q-20 -30 0 -60" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none" opacity=".7"/>
<circle cx="140" cy="120" r="46" fill="#2f6f8f" opacity=".2"/><circle cx="1090" cy="110" r="70" fill="#e9a08a" opacity=".25"/>`));
out("demo/lisbon-miradouro.svg", svg(W, H, `
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<circle cx="600" cy="400" r="150" fill="#ffd27a"/>
<path d="M0 520 L100 470 H220 L300 520 L400 450 H520 L600 500 L720 440 H860 L960 500 L1080 460 H1200 V800 H0Z" fill="#9a4a5c"/>
<path d="M0 600 L140 540 L260 590 L420 520 L600 580 L780 510 L940 580 L1100 530 L1200 570 V800 H0Z" fill="#5d2e4f"/>
<rect y="700" width="${W}" height="100" fill="#2e1f3e"/><rect x="0" y="690" width="${W}" height="14" fill="#7b5a8a"/>
${[120, 330, 540, 750, 960].map(x => `<rect x="${x}" y="640" width="10" height="60" fill="#2e1f3e"/><circle cx="${x + 5}" cy="632" r="10" fill="#ffd27a"/>`).join("")}
${[[200, 90], [330, 160], [900, 80], [1040, 190], [740, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff" opacity=".8"/>`).join("")}`,
  grad("sky", "#ff8a65", "#6a4c93")));
out("demo/ember-logo.svg", svg(1024, 1024, `
<rect width="1024" height="1024" fill="#fff4e3"/>
<circle cx="512" cy="512" r="380" fill="#ffe3bf"/>
<path d="M512 150 C600 300 720 360 720 560 C720 700 630 800 512 800 C394 800 304 700 304 560 C304 470 350 410 400 350 C420 420 450 450 480 460 C470 360 480 250 512 150Z" fill="url(#f1)"/>
<path d="M512 330 C560 420 620 470 620 580 C620 670 575 730 512 730 C449 730 404 670 404 590 C404 520 450 490 470 440 C485 480 500 495 512 495 C520 440 512 400 512 330Z" fill="url(#f2)"/>
<circle cx="512" cy="660" r="46" fill="#fff4e3"/>
<text x="512" y="900" text-anchor="middle" font-family="Georgia, serif" font-size="92" font-weight="700" fill="#7a2f0d" letter-spacing="6">EMBER</text>`,
  grad("f1", "#ff8a1f", "#e0420f") + grad("f2", "#ffd36a", "#ff8a1f")));
out("demo/fox-snow.svg", svg(W, H, `
<rect width="${W}" height="${H}" fill="url(#sky)"/>
${[[100, 100], [260, 220], [420, 90], [600, 200], [780, 110], [960, 230], [1100, 120], [180, 380], [980, 400]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/>`).join("")}
<path d="M0 520 Q300 440 600 520 T1200 500 V800 H0Z" fill="#e8f1f8"/><path d="M0 600 Q300 540 600 610 T1200 590 V800 H0Z" fill="#fff"/>
<path d="M150 420 l60 -150 l50 120z M960 380 l50 -170 l50 170z" fill="#2d5a4b"/><path d="M80 520 l90 -260 l90 260z M900 520 l110 -300 l110 300z" fill="#356b5a"/>
<g transform="translate(470 360)"><path d="M0 220 C-80 210 -120 130 -60 80 C-80 100 -20 170 40 160Z" fill="#e8742c"/>
<ellipse cx="170" cy="200" rx="170" ry="90" fill="#f08a3c"/><path d="M290 150 L340 50 L380 150 L430 80 L440 190 C430 250 340 270 290 230Z" fill="#f08a3c"/>
<path d="M330 215 C360 250 420 245 440 200 C400 215 370 205 330 215Z" fill="#fff"/><circle cx="395" cy="162" r="8" fill="#222"/><circle cx="441" cy="195" r="10" fill="#222"/>
<path d="M-10 190 C-50 170 -30 120 -60 100 C-10 90 40 140 30 200Z" fill="#fff"/>
<rect x="80" y="260" width="22" height="50" rx="10" fill="#4a2a1a"/><rect x="220" y="260" width="22" height="50" rx="10" fill="#4a2a1a"/></g>`,
  grad("sky", "#274472", "#9cc7e8")));
out("demo/home-office.svg", svg(W, H, `
<rect width="${W}" height="${H}" fill="#e9eef0"/><rect y="560" width="${W}" height="240" fill="#c9a77d"/>
<rect x="140" y="110" width="260" height="190" rx="8" fill="#fff" stroke="#b9c3c8" stroke-width="8"/><path d="M170 270 L250 190 L310 240 L350 210 L380 270Z" fill="#7fb6a3"/><circle cx="330" cy="160" r="22" fill="#f6c21a"/>
<rect x="260" y="440" width="680" height="30" rx="8" fill="#6b4a2f"/><rect x="290" y="470" width="24" height="200" fill="#4e3622"/><rect x="890" y="470" width="24" height="200" fill="#4e3622"/>
<rect x="500" y="290" width="290" height="150" rx="10" fill="#2a2f36"/><rect x="512" y="302" width="266" height="126" rx="4" fill="#8fd0f0"/><path d="M512 400 L600 340 L660 380 L720 330 L778 390 V428 H512Z" fill="#6aa97d"/><rect x="630" y="440" width="30" height="20" fill="#2a2f36"/>
<rect x="800" y="400" width="80" height="40" rx="6" fill="#e9a08a"/><rect x="330" y="410" width="60" height="30" rx="4" fill="#fff"/><rect x="340" y="398" width="40" height="14" rx="4" fill="#fff"/>
<rect x="990" y="380" width="70" height="90" rx="8" fill="#c4553b"/><path d="M1025 380 C1000 330 1010 290 1025 260 C1040 290 1050 330 1025 380Z" fill="#4c9a5f"/><path d="M1025 380 C1060 340 1090 330 1100 300 C1070 310 1040 340 1025 380Z" fill="#3b7d4b"/>
<rect x="520" y="560" width="160" height="40" rx="18" fill="#2a2f36"/><rect x="590" y="600" width="20" height="90" fill="#2a2f36"/><ellipse cx="600" cy="700" rx="90" ry="14" fill="#2a2f36"/>`));
out("demo/mars-poster.svg", svg(800, 1100, `
<rect width="800" height="1100" fill="url(#bg)"/>
${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 197) % 800}" cy="${(i * 331) % 520}" r="${1 + (i % 3)}" fill="#fff" opacity=".7"/>`).join("")}
<circle cx="400" cy="480" r="260" fill="url(#mars)"/><path d="M200 470 q80 -30 160 0 t160 0 M170 540 q100 -30 200 10 t200 -10" stroke="#8c2f1c" stroke-width="12" fill="none" opacity=".4" stroke-linecap="round"/>
<ellipse cx="480" cy="400" rx="46" ry="30" fill="#8c2f1c" opacity=".35"/><ellipse cx="300" cy="580" rx="60" ry="26" fill="#8c2f1c" opacity=".3"/>
<path d="M0 900 Q200 800 400 870 T800 840 V1100 H0Z" fill="#7a2a19"/><path d="M0 980 Q250 920 450 970 T800 950 V1100 H0Z" fill="#5a1f12"/>
<g transform="translate(560 770)"><rect x="-4" y="0" width="8" height="90" fill="#ddd"/><path d="M-60 0 q60 -70 120 0z" fill="#fff"/></g>
<text x="400" y="1010" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="64" font-weight="800" letter-spacing="14" fill="#ffe3bf">VISIT MARS</text>
<text x="400" y="1056" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="22" letter-spacing="8" fill="#ffb98a">THE RED PLANET AWAITS</text>`,
  `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1030"/><stop offset=".6" stop-color="#3a1a3a"/><stop offset="1" stop-color="#7a2a19"/></linearGradient><radialGradient id="mars" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#ffb07a"/><stop offset=".6" stop-color="#d9552b"/><stop offset="1" stop-color="#8c2f1c"/></radialGradient>`));
out("demo/sourdough.svg", svg(W, H, `
<rect width="${W}" height="${H}" fill="#efe3d0"/><rect y="520" width="${W}" height="280" fill="#b98b5c"/>
<path d="M0 520 H1200" stroke="#a07548" stroke-width="6"/>
<rect x="760" y="240" width="300" height="260" fill="#fff" opacity=".5"/><path d="M910 240 V500 M760 370 H1060" stroke="#d8c9ae" stroke-width="8"/>
<ellipse cx="520" cy="560" rx="330" ry="70" fill="#8a6038" opacity=".4"/>
<path d="M200 520 C200 330 340 250 520 250 C700 250 840 330 840 520 C840 580 700 620 520 620 C340 620 200 580 200 520Z" fill="#c98a3d"/>
<path d="M230 500 C240 350 360 280 520 280 C680 280 800 350 810 500 C760 540 640 560 520 560 C400 560 280 540 230 500Z" fill="#dea45a"/>
<path d="M350 330 C400 400 420 450 400 520 M470 300 C520 380 530 450 510 530 M600 305 C640 380 660 440 650 520" stroke="#f6ddb0" stroke-width="22" fill="none" stroke-linecap="round" opacity=".9"/>
<g fill="#fff" opacity=".6">${[[300, 480], [420, 540], [560, 500], [700, 520], [640, 340], [380, 380]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join("")}</g>
<rect x="900" y="480" width="180" height="120" rx="14" fill="#fff"/><rect x="915" y="495" width="150" height="40" rx="8" fill="#e6d3b3"/><path d="M930 580 h120" stroke="#c9b08b" stroke-width="8" stroke-linecap="round"/>`));
out("demo/reading-nook.svg", svg(W, H, `
<rect width="${W}" height="${H}" fill="#d8e4dc"/><rect y="580" width="${W}" height="220" fill="#b58a62"/>
<rect x="760" y="90" width="320" height="420" rx="160" fill="#a9d1e8"/><rect x="760" y="90" width="320" height="420" rx="160" fill="none" stroke="#fff" stroke-width="14"/><path d="M920 90 V510 M760 300 H1080" stroke="#fff" stroke-width="10"/>
<circle cx="990" cy="190" r="34" fill="#fff4b8"/>
<rect x="80" y="160" width="520" height="22" rx="6" fill="#7a5638"/><rect x="80" y="330" width="520" height="22" rx="6" fill="#7a5638"/>
${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${100 + i * 56}" y="${74 + (i % 3) * 6}" width="44" height="${86 - (i % 3) * 6}" rx="3" fill="${["#c4553b", "#2f6f8f", "#e9b44c", "#4c9a5f", "#8e5ea2"][i % 5]}"/>`).join("")}
${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${110 + i * 70}" y="${252 + (i % 2) * 8}" width="52" height="${78 - (i % 2) * 8}" rx="3" fill="${["#2f6f8f", "#c4553b", "#4c9a5f", "#e9b44c", "#8e5ea2", "#6b8f9c"][i]}"/>`).join("")}
<g transform="translate(330 430)"><path d="M0 150 C0 70 40 20 130 20 C220 20 260 70 260 150 V230 H0Z" fill="#c4553b"/><rect x="-30" y="120" width="70" height="140" rx="30" fill="#a8432d"/><rect x="220" y="120" width="70" height="140" rx="30" fill="#a8432d"/><rect x="30" y="150" width="200" height="90" rx="20" fill="#d9674b"/>
<rect x="20" y="260" width="12" height="60" fill="#4e3622"/><rect x="228" y="260" width="12" height="60" fill="#4e3622"/></g>
<rect x="670" y="400" width="12" height="250" fill="#444"/><path d="M630 400 L720 400 L700 330 L650 330Z" fill="#ffe29a"/><ellipse cx="676" cy="660" rx="50" ry="10" fill="#444"/>
<ellipse cx="520" cy="720" rx="200" ry="40" fill="#e9b44c" opacity=".55"/>`));

// ---------- GPT icons (256x256, flat, no text, no people) ----------
const icons = {
  "image-generator": ["#7c5cff", "#ff8ad1", `<rect x="62" y="70" width="132" height="116" rx="16" fill="#fff"/><circle cx="102" cy="108" r="14" fill="#ffd45e"/><path d="M62 170 L110 124 L140 152 L162 132 L194 170 V176 a10 10 0 0 1 -10 10 H72 a10 10 0 0 1 -10 -10Z" fill="#7c5cff"/>`],
  "data-analyst": ["#19b27a", "#0a6b8f", `<rect x="62" y="130" width="28" height="56" rx="6" fill="#fff"/><rect x="104" y="96" width="28" height="90" rx="6" fill="#fff"/><rect x="146" y="64" width="28" height="122" rx="6" fill="#ffd45e"/>`],
  "creative-writing-coach": ["#ff9a5c", "#e0446a", `<path d="M70 190 L82 148 L168 62 a14 14 0 0 1 20 0 l6 6 a14 14 0 0 1 0 20 L108 174Z" fill="#fff"/><path d="M70 190 L82 148 L108 174Z" fill="#ffd45e"/>`],
  "coloring-book-hero": ["#ffd45e", "#ff7a59", `<circle cx="128" cy="128" r="64" fill="#fff"/><circle cx="104" cy="108" r="16" fill="#e0446a"/><circle cx="150" cy="104" r="14" fill="#19b27a"/><circle cx="150" cy="148" r="16" fill="#4a90e2"/><circle cx="106" cy="150" r="12" fill="#ffd45e"/>`],
  "laundry-buddy": ["#58c4f2", "#3b6fe0", `<rect x="68" y="60" width="120" height="136" rx="18" fill="#fff"/><circle cx="128" cy="140" r="38" fill="#58c4f2"/><circle cx="128" cy="140" r="24" fill="#fff" opacity=".7"/><circle cx="92" cy="84" r="7" fill="#3b6fe0"/><circle cx="114" cy="84" r="7" fill="#3b6fe0"/>`],
  "tech-support-advisor": ["#5b6b8c", "#2a3550", `<rect x="58" y="70" width="140" height="92" rx="12" fill="#fff"/><rect x="108" y="170" width="40" height="14" fill="#fff"/><rect x="84" y="184" width="88" height="10" rx="5" fill="#fff"/><path d="M96 106 l20 16 -20 16 M132 138 h28" stroke="#2a3550" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`],
  "trip-planner-pro": ["#2cc3b0", "#1f78d1", `<circle cx="128" cy="128" r="62" fill="#fff"/><path d="M128 66 a62 62 0 0 1 0 124 M66 128 h124 M128 66 c-30 20 -30 104 0 124 M128 66 c30 20 30 104 0 124" stroke="#1f78d1" stroke-width="7" fill="none"/><path d="M164 92 L120 120 L92 164 L136 136Z" fill="#ffd45e"/>`],
  "resume-coach": ["#6a7cf0", "#3a47b8", `<rect x="76" y="56" width="104" height="144" rx="12" fill="#fff"/><circle cx="128" cy="96" r="16" fill="#6a7cf0"/><path d="M96 138 h64 M96 158 h64 M96 178 h40" stroke="#b9c0f5" stroke-width="9" stroke-linecap="round"/>`],
  "recipe-remix": ["#ff7a59", "#d9322d", `<path d="M76 150 a52 40 0 0 1 104 0z" fill="#fff"/><rect x="70" y="150" width="116" height="18" rx="9" fill="#ffd45e"/><path d="M98 130 q-14 -26 0 -44 M128 128 q-14 -26 0 -50 M158 130 q-14 -26 0 -44" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none"/><rect x="92" y="178" width="72" height="12" rx="6" fill="#fff" opacity=".8"/>`],
  "study-buddy": ["#8e5ea2", "#4a2f78", `<path d="M128 70 L212 108 L128 146 L44 108Z" fill="#fff"/><path d="M82 128 V164 C100 186 156 186 174 164 V128 L128 150Z" fill="#ffd45e"/><rect x="204" y="112" width="8" height="52" rx="4" fill="#fff"/>`],
  "sql-sidekick": ["#2b8fd9", "#16406e", `<ellipse cx="128" cy="76" rx="58" ry="22" fill="#fff"/><path d="M70 76 V124 c0 12 26 22 58 22 s58 -10 58 -22 V76 c0 12 -26 22 -58 22 S70 88 70 76Z" fill="#cfe6f8"/><path d="M70 124 V172 c0 12 26 22 58 22 s58 -10 58 -22 V124 c0 12 -26 22 -58 22 S70 136 70 124Z" fill="#fff"/>`],
  "garden-planner": ["#6cc24a", "#1f8a4c", `<path d="M128 196 V108" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M128 150 C88 150 72 124 72 96 C104 96 128 114 128 150Z" fill="#fff"/><path d="M128 130 C168 130 184 104 184 76 C152 76 128 94 128 130Z" fill="#ffd45e"/><rect x="82" y="190" width="92" height="14" rx="7" fill="#fff" opacity=".85"/>`],
  "pitch-deck-doctor": ["#ff5c8a", "#9b2fae", `<rect x="52" y="70" width="152" height="104" rx="12" fill="#fff"/><path d="M80 146 L112 112 L136 134 L176 92" stroke="#9b2fae" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="122" y="180" width="12" height="26" fill="#fff"/><rect x="96" y="204" width="64" height="10" rx="5" fill="#fff"/>`],
  "language-partner-spanish": ["#ffb400", "#e0442a", `<path d="M62 78 a16 16 0 0 1 16 -16 h72 a16 16 0 0 1 16 16 v52 a16 16 0 0 1 -16 16 h-44 l-30 28 v-28 a16 16 0 0 1 -14 -16Z" fill="#fff"/><path d="M130 156 h48 a16 16 0 0 0 16 -16 v-40 h12 a14 14 0 0 1 14 14 v52 a14 14 0 0 1 -14 14 h-4 v24 l-26 -24 h-32 a14 14 0 0 1 -14 -14Z" fill="#ffe3a0"/><circle cx="100" cy="104" r="8" fill="#e0442a"/><circle cx="128" cy="104" r="8" fill="#e0442a"/>`],
};
for (const [id, [a, b, art]] of Object.entries(icons)) {
  out(`gpt/${id}.svg`, svg(256, 256, `<rect width="256" height="256" rx="56" fill="url(#g)"/>${art}`, grad("g", a, b, 1, 1)));
}
console.log("art written:", 10, "demo images,", Object.keys(icons).length, "GPT icons");
