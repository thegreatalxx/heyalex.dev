// Draws the picture a shared link shows, one for each project and one for the
// résumé, into public/images/og/. Run `npm run projects:og` after changing a
// project's name, line or picture. The files are committed, so a build and the
// deployed worker never have to draw anything. PNG because the repo ignores .jpg.
import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";
import sharp from "sharp";

const root = fileURLToPath(new URL("..", import.meta.url));
const { projects, resume } = JSON.parse(readFileSync(`${root}config/heyalex.generated.json`, "utf8"));
const font = (file, name, weight) => ({ name, weight, style: "normal", data: readFileSync(`${root}lib/fonts/${file}`) });
const fonts = [font("DM-Sans-Semibold.ttf", "DM Sans", 600), font("Geist-Regular.ttf", "Geist", 400), font("GeistMono-Regular.ttf", "Geist Mono", 400)];
const out = `${root}public/images/og/`;
await mkdir(out, { recursive: true });

const box = (style, ...children) => h("div", { style: { display: "flex", ...style } }, ...children);

async function draw(id, title, line, picture) {
  // satori can't read webp
  const shot = picture && `data:image/jpeg;base64,${(await sharp(picture).resize(1000).jpeg({ quality: 90 }).toBuffer()).toString("base64")}`;
  const card = box(
    { width: "100%", height: "100%", background: "#07080e", color: "#ecebe6", position: "relative", overflow: "hidden" },
    box(
      { flexDirection: "column", justifyContent: "space-between", width: shot ? 470 : 1080, height: "100%", padding: "64px 0 60px 64px" },
      box(
        { flexDirection: "column" },
        box({ fontFamily: "DM Sans", fontWeight: 600, fontSize: title.length > 12 ? 56 : 72, lineHeight: 1.05 }, title),
        box({ fontFamily: "Geist", fontSize: 30, lineHeight: 1.35, color: "#a3a3ad", marginTop: 24 }, line),
      ),
      box({ fontFamily: "Geist Mono", fontSize: 24, color: "#ffb04d" }, "heyalex.dev"),
    ),
    shot ? h("img", { src: shot, width: 864, height: 540, style: { position: "absolute", left: 580, top: 64, borderRadius: 16, border: "1px solid #2a2c36" } }) : null,
  );
  const png = Buffer.from(await new ImageResponse(card, { width: 1200, height: 630, fonts }).arrayBuffer());
  await writeFile(`${out}${id}.png`, await sharp(png).png({ palette: true, quality: 92, effort: 10 }).toBuffer());
}

for (const p of projects) await draw(p.id, p.n, p.d, `${root}public/images/projects/${p.id}.webp`);
await draw("resume", resume.name, `Résumé. ${resume.role}. ${resume.place}.`);
console.log(`drew ${projects.length + 1} cards`);
