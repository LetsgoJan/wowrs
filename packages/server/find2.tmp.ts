import * as S from "@wowrs/shared";
const map = S.MAPS.town; const T = S.TILE_SIZE;
for (const o of S.mapStations(map)) if (o.job === "woodcutting" || o.job === "fishing") console.log("station", o.type, o.x / T, o.y / T);
for (const o of S.mapJobNpcs(map)) console.log("npc", o.job, o.x / T, o.y / T);
const trees = S.mapWorkObjects(map).filter((o) => o.type === "choppableTree");
console.log("trees center", trees.reduce((s, o) => s + o.x, 0) / trees.length / T, trees.reduce((s, o) => s + o.y, 0) / trees.length / T);
