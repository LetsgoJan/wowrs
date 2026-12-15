import { MAPS, terrainAt } from "@wowrs/shared";
const ch: Record<string, string> = { house: "H", door: "D", ground: ".", stone: "s", woodenWall: "#", grass: " ", lightGrass: " ", darkGrass: " ", forest: "f", sand: "~", water: "w", shallowWater: "w", pier: "=", ship: "S", rock: "r" };
const [x0, x1, y0, y1, step] = process.argv.slice(2).map(Number);
let head = "     "; for (let x = x0; x < x1; x += step) head += Math.floor(x / 10) % 10 === 0 && x % 10 < step ? "|" : " "; console.log(head);
for (let y = y0; y < y1; y += step) { let row = String(y).padStart(4) + " "; for (let x = x0; x < x1; x += step) row += ch[terrainAt(MAPS.town, x, y) ?? ""] ?? "?"; console.log(row); }
