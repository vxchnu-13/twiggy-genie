// Downloads freely licensed dish photos from Wikipedia into public/food. Run: node scripts/photos.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const WANT = {
  // one per dish (a second title after | is the fallback)
  "aloo-paratha": "Aloo paratha",
  "bhel-puri": "Bhelpuri",
  "butter-chicken": "Butter chicken",
  "chettinad-chicken": "Chicken Chettinad|Chettinad cuisine",
  "chicken-kathi-roll": "Kati roll",
  "chilli-paneer": "Chilli paneer|Paneer",
  "chocolate-brownie": "Chocolate brownie",
  "chole-bhature": "Chole bhature",
  "crab-masala": "Crab masala|Chilli crab",
  "dabeli": "Dabeli",
  "dal-makhani": "Dal makhani",
  "egg-biryani": "Egg biryani|Egg curry",
  "egg-fried-rice": "Egg fried rice|Fried rice",
  "fish-fry": "Fish fry|Fried fish",
  "fruit-custard": "Fruit salad|Custard",
  "grilled-chicken-bowl": "Barbecue chicken",
  "gulab-jamun": "Gulab jamun",
  "hyderabadi-chicken-biryani": "Hyderabadi biryani",
  "idli-sambar": "Idli",
  "jeera-rice": "Jeera rice",
  "kadai-paneer": "Kadai paneer|Paneer",
  "kung-pao-chicken": "Kung Pao chicken",
  "lemon-rice": "Lemon rice",
  "masala-dosa": "Masala dosa",
  "medu-vada": "Vada (food)|Medu vada",
  "millet-khichdi": "Khichdi",
  "mutton-biryani": "Biryani",
  "mysore-masala-dosa": "Mysore masala dosa|Dosa (food)",
  "paneer-biryani": "Paneer biryani|Pilaf",
  "paneer-butter-masala": "Paneer makhani|Shahi paneer",
  "paneer-tikka-salad": "Paneer tikka",
  "pani-puri": "Panipuri",
  "pav-bhaji": "Pav bhaji",
  "peanut-chikki": "Chikki",
  "prawn-curry": "Prawn curry|Chemmeen curry",
  "quinoa-salad": "Quinoa",
  "rasmalai": "Ras malai",
  "rava-upma": "Upma",
  "rogan-josh": "Rogan josh",
  "schezwan-fried-rice": "Fried rice",
  "sprouts-chaat": "Sprouting",
  "vada-pav": "Vada pav",
  "veg-dum-biryani": "Biryani",
  "veg-hakka-noodles": "Chow mein",
  "veg-manchurian": "Manchurian (dish)|Gobi manchurian",
  "veg-thali": "Thali",
  // category fallbacks
  biryani: "Biryani", dosa: "Dosa (food)", idli: "Idli", noodles: "Chow mein", chicken: "Butter chicken",
  paneer: "Paneer tikka", seafood: "Fish fry", salad: "Salad", dessert: "Gulab jamun", default: "Thali",
};
const headers = { "User-Agent": "TwiggyGenie/1.0 (student project)" };
mkdirSync("public/food", { recursive: true });
const credits = [];
const old = existsSync("public/food/CREDITS.txt") ? readFileSync("public/food/CREDITS.txt", "utf8") : "";
for (const [file, title] of Object.entries(WANT)) {
  if (existsSync(`public/food/${file}.jpg`) && old.includes(`${file}.jpg:`)) {
    credits.push(old.split("\n").find((l) => l.startsWith(`${file}.jpg:`)));
    continue;
  }
  let error = "no free photo";
  for (const name of title.split("|")) {
    try {
      const q = new URLSearchParams({ action: "query", format: "json", redirects: "1", titles: name,
        prop: "pageimages", piprop: "thumbnail|name", pilicense: "free", pithumbsize: "640" });
      const data = await (await fetch(`https://en.wikipedia.org/w/api.php?${q}`, { headers })).json();
      const page = Object.values(data.query.pages)[0];
      if (!page.thumbnail) continue;
      const res = await fetch(page.thumbnail.source, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      writeFileSync(`public/food/${file}.jpg`, Buffer.from(await res.arrayBuffer()));
      credits.push(`${file}.jpg: https://commons.wikimedia.org/wiki/File:${encodeURIComponent(page.pageimage)}`);
      console.log("saved", file);
      error = "";
      break;
    } catch (e) {
      error = e.message;
    }
  }
  if (error) console.log("FAILED", file, error);
  await new Promise((r) => setTimeout(r, 1500));
}
writeFileSync("public/food/CREDITS.txt", "Photos from Wikimedia Commons. Author and licence are on each page.\n" + credits.join("\n") + "\n");
