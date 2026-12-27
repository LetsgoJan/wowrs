/*
 * Draws docs/town.png, the map of Driftmoor and the lands around it, and docs/sketches/map-update.svg, the same with
 * names and a legend. It starts from town-before.png (the map before it became twice as wide) and is always the same.
 * Run with: npm run generate:town -w @prymoris/shared
 */
const fs=require('fs');const {PNG}=require('pngjs');
const src=PNG.sync.read(fs.readFileSync(__dirname+'/town-before.png'));
const OW=980,W=1960,H=1250,OX=980;
const C={water:0x0072ff,ground:0x745e24,stone:0x484746,rock:0x000000,dark:0x093916,light:0x14e70f,grass:0x21a81e,forest:0x4e4a07,hot:0x3b0511,superHot:0x840823,ash:0x1f090e,volcano:0x843c26,lava:0xf17611,snowMt:0x818181,snow:0xffffff,snowGr:0xe0e0e0,sand:0xfffb00,shallow:0x4cc8b5,house:0xa0522d,wall:0x5d3a1a,pier:0xc19a6b,ship:0x6b4226,ice:0xa5f2f3,door:0x7b3f00,gate:0x8a5a2b};
const known=new Set(Object.values(C));
const old=new Int32Array(OW*H);
for(let i=0;i<OW*H;i++)old[i]=(src.data[i*4]<<16)|(src.data[i*4+1]<<8)|src.data[i*4+2];
// single-pixel markers take the floor next to them
for(let k=0;k<3;k++)for(let i=0;i<OW*H;i++)if(!known.has(old[i]))for(const d of[1,-1,OW,-OW,2,-2])if(known.has(old[i+d])){old[i]=old[i+d];break}
const o=(x,y)=>x<0||y<0||x>=OW||y>=H?-1:old[y*OW+x];
const g=new Int32Array(W*H).fill(C.forest);
const get=(x,y)=>x<0||y<0||x>=W||y>=H?-1:g[y*W+x];
const set=(x,y,c)=>{if(x>=0&&y>=0&&x<W&&y<H)g[y*W+x]=c};
let seed=7;const rnd=()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
const hash=(x,y,s)=>{let h=(x*374761393+y*668265263+s*1274126177)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
const noise=(x,y,sc,s=0)=>{let t=0,w=0;for(let o=0,q=sc,a=1;o<3;o++,q/=2,a/=2){const ix=Math.floor(x/q),iy=Math.floor(y/q),tx=x/q-ix,ty=y/q-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty),A=(i,j)=>hash(ix+i,iy+j,s+o*101);const p=A(0,0)+(A(1,0)-A(0,0))*sx,r=A(0,1)+(A(1,1)-A(0,1))*sx;t+=(p+(r-p)*sy)*a;w+=a}return t/w};
const wob=(x,y,sc,amp,s)=>(noise(x,y,sc,s)-.5)*2*amp;
const disk=(cx,cy,r,f)=>{for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++)if((x-cx)**2+(y-cy)**2<=r*r&&get(x,y)>=0){const v=typeof f==='function'?f(get(x,y),x,y):f;if(v!=null)set(x,y,v)}};
const spline=p=>{const out=[];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c,n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1]));for(let s=0;s<n;s++){const t=s/n,q=k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t);out.push([q(0),q(1)])}}out.push(p[p.length-1]);return out};
const stroke=(p,r,f)=>{for(const[x,y]of spline(p))disk(x+wob(x,y,18,3,61),y+wob(x,y,18,3,62),typeof r==='function'?r(x,y):r,f)};
const blob=(cx,cy,rx,ry,f,rough=.18,s=5)=>{for(let y=Math.floor(cy-ry*1.4);y<=cy+ry*1.4;y++)for(let x=Math.floor(cx-rx*1.4);x<=cx+rx*1.4;x++){if(get(x,y)<0)continue;const d=Math.hypot((x-cx)/rx,(y-cy)/ry)+wob(x,y,Math.min(rx,ry)*.7,rough,s);if(d<1){const v=typeof f==='function'?f(get(x,y),x,y,d):f;if(v!=null)set(x,y,v)}}};
const all=f=>{for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=f(x,y,g[y*W+x]);if(v!=null)g[y*W+x]=v}};

// ---- irregular regions: polygons, bent by noise of four sizes ----
const WX=new Float32Array(W*H),WY=new Float32Array(W*H);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;WX[i]=wob(x,y,130,75,201)+wob(x,y,44,34,202)+wob(x,y,13,9,203);WY[i]=wob(x,y,130,75,204)+wob(x,y,44,34,205)+wob(x,y,13,9,206)}
const region=(p,k=1)=>{const m=new Uint8Array(W*H);const xs=p.map(a=>a[0]),ys=p.map(a=>a[1]);const x0=Math.max(0,Math.min(...xs)-90),x1=Math.min(W,Math.max(...xs)+90),y0=Math.max(0,Math.min(...ys)-90),y1=Math.min(H,Math.max(...ys)+90);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*W+x,u=x+WX[i]*k,v=y+WY[i]*k;let c=0;for(let a=0,b=p.length-1;a<p.length;b=a++)if((p[a][1]>v)!==(p[b][1]>v)&&u<(p[b][0]-p[a][0])*(v-p[a][1])/(p[b][1]-p[a][1])+p[a][0])c^=1;m[i]=c}return m};
const paint=(m,f)=>{for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(m[i]){const v=typeof f==='function'?f(g[i],x,y):f;if(v!=null)g[i]=v}}};
const dist=(test,max)=>{const d=new Uint8Array(W*H).fill(255);let q=[];for(let i=0;i<W*H;i++)if(test(g[i],i%W,(i/W)|0)){d[i]=0;q.push(i)}for(let n=1;n<=max;n++){const z=[];for(const i of q){const x=i%W;for(const j of[x?i-1:-1,x<W-1?i+1:-1,i-W,i+W])if(j>=0&&j<W*H&&d[j]===255){d[j]=n;z.push(j)}}q=z}return d};
const over=(...from)=>to=>c=>from.includes(c)?to:null;
const net=(x0,x1,y0,y1,step,keep,draw)=>{const N={};for(let j=0,y=y0;y<=y1;y+=step,j++)for(let i=0,x=x0;x<=x1;x+=step,i++)N[i+','+j]=[x+(rnd()-.5)*step*1.1,y+(rnd()-.5)*step*1.1];
  for(const k in N){const[i,j]=k.split(',').map(Number);for(const[a,b]of[[1,0],[0,1]]){const m=N[(i+a)+','+(j+b)];if(m&&rnd()<keep){const n=N[k];draw(n,[(n[0]+m[0])/2+(rnd()-.5)*44,(n[1]+m[1])/2+(rnd()-.5)*44],m)}}}};
const meadow=(x,y)=>{const n=noise(x,y,62,31);if(noise(x,y,30,32)>.73)return C.forest;return n>.62?C.light:n<.33?C.dark:C.grass};

// 1. the map of now, without its river and small swamp
all((x,y)=>x>=OX?o(x-OX,y):null);
all((x,y,c)=>{const a=x-OX;if(a<205||a>398||y<255||y>1165||(c!==C.water&&c!==C.shallow))return;
  if(y<268&&a>355)return;if(((a-318)/52)**2+((y-592)/40)**2<1)return;
  for(let d=1;d<30;d++)for(const q of[-d,d]){const v=o(a+q,y);if(v!==C.water&&v!==C.shallow&&v>=0)return v}});
all((x,y,c)=>x>=980&&x<1100&&y>880&&y<1020&&[C.water,C.shallow,C.dark].includes(c)?(noise(x,y,20,99)>.46?C.forest:C.dark):null);

// 2. west: forest, plain, the end of Stonecrown, the fire mountains
paint(region([[-90,160],[120,200],[320,380],[500,360],[560,470],[600,560],[500,600],[390,610],[300,680],[330,745],[470,745],[610,775],[680,850],[610,925],[480,900],[375,935],[340,1010],[420,1075],[530,1095],[560,1330],[-90,1330]]),(c,x,y)=>x<OX?meadow(x,y):null);
for(const[x,y,a,b]of[[640,980,30,20],[760,690,34,18],[715,1090,26,30],[560,680,16,24],[850,860,30,17]])blob(x,y,a,b,(c,x,y)=>c===C.forest?meadow(x,y):null,.5,noise(x,y,9)*99|0);
for(const[x,y,a,b]of[[150,560,34,20],[230,900,26,38],[90,820,20,28],[210,760,17,13],[120,1000,30,14]])blob(x,y,a,b,C.forest,.55,(x*7)%97);
const ROCKW=region([[680,-90],[1010,-90],[1010,520],[1050,600],[1030,690],[975,745],[950,665],[905,700],[850,650],[870,585],[800,560],[745,490],[790,430],[735,370],[690,300],[720,230],[650,150],[690,60]]);
paint(ROCKW,(c,x,y)=>x<OX||c===C.forest?C.rock:null);
const FIRE=region([[-90,-90],[745,-90],[800,15],[785,70],[735,105],[670,160],[715,200],[800,205],[850,260],[790,325],[735,300],[690,350],[745,425],[770,520],[745,640],[700,725],[640,655],[640,560],[585,470],[530,455],[480,380],[430,410],[425,515],[385,610],[305,650],[255,565],[275,465],[215,385],[150,425],[100,345],[60,235],[-90,270]]);
paint(FIRE,(c,x)=>x<OX?C.ash:null);
const FI=new Uint8Array(W*H);for(let i=0;i<W*H;i++)FI[i]=g[i]===C.ash?1:0;
{const inRock=(x,y)=>x>=0&&x<1012&&ROCKW[(y|0)*W+(x|0)];
 const floor=(x,y)=>{const n=noise(x,y,70,401);return n>.57?C.dark:n<.38?C.stone:C.grass};
 net(680,1000,20,730,56,.74,(a,b,c)=>stroke([a,b,c],(x,y)=>2.2+noise(x,y,28,402)*3.4,(k,x,y)=>k===C.rock&&inRock(x,y)?floor(x,y):null));
 for(const[x,y,a,b]of[[850,110,24,14],[790,390,17,26],[860,455,28,17],[820,205,15,20],[930,480,18,12],[905,620,22,15],[880,310,14,19],[960,690,13,18]])blob(x,y,a,b,(c,u,v)=>inRock(u,v)&&c!==C.ash?floor(x,y):null,.6,x%43);}
const LAVA=region([[395,-90],[640,-90],[610,25],[700,70],[665,140],[600,165],[625,245],[570,310],[520,225],[470,235],[425,325],[390,240],[345,205],[265,235],[270,150],[345,115],[330,30]]);

// 3. Stonecrown, Eldergrove, Frostpeak and the coast run into each other
const keep=(x,y)=>(x>1486&&x<1554&&y>136&&y<190)||Math.hypot(x-1842,y-85)<46;
// the forest goes up along the river
paint(region([[1180,570],[1150,470],[1195,410],[1210,330],[1270,290],[1330,350],[1300,430],[1335,530]]),c=>c===C.rock?C.forest:c===C.stone?C.dark:null);
paint(region([[1400,590],[1385,500],[1430,470],[1475,520],[1460,600]]),c=>c===C.rock?C.forest:null);
// the mountains come down west of it and east of the town
paint(region([[1000,470],[1130,480],[1165,560],[1125,640],[1135,730],[1085,770],[1060,690],[1010,640]]),(c,x,y)=>c===C.forest?C.rock:c===C.grass?C.dark:null);
paint(region([[1540,490],[1660,470],[1650,560],[1680,640],[1630,680],[1590,620],[1550,580]]),c=>c===C.forest||c===C.grass?C.rock:null);
for(const[x,y,a,b]of[[1190,585,17,11],[1385,770,22,12],[1160,800,12,17],[1480,770,20,13]])blob(x,y,a,b,c=>c===C.forest?C.rock:null,.5,(x*3)%89);
// the coast land: over the old town, up to the old quarry and the old snow branch
const COAST=region([[1640,840],[1655,760],[1610,720],[1660,650],[1690,560],[1655,480],[1690,400],[1735,410],[1760,320],[1815,350],[1900,400],[1920,860],[1780,850],[1700,900]]);
paint(COAST,(c,x,y)=>{if([C.water,C.shallow,C.sand,C.ground].includes(c)&&!(x<1720&&y<640&&c===C.sand)&&!(x>1735&&x<1762&&false))return x<1840&&c===C.ground&&(y>330&&y<800)?meadow(x,y):null;return meadow(x,y)});
all((x,y,c)=>x>1625&&x<1865&&y>560&&y<800&&([C.house,C.wall,C.stone,C.pier].includes(c)||c===C.sand&&x<1725)?meadow(x,y):null);
// the snow line, with the spur to Driftmoor
const SNOW=region([[925,-90],[955,60],[930,150],[975,215],[1010,275],[1045,235],[1080,265],[1140,205],[1215,190],[1245,280],[1290,330],[1325,240],[1400,175],[1455,130],[1485,250],[1455,320],[1500,380],[1488,440],[1515,510],[1560,575],[1590,500],[1650,440],[1620,375],[1670,320],[1610,265],[1650,170],[1700,215],[1725,290],[1760,190],[1800,170],[1815,270],[1790,340],[1840,385],[1890,350],[2050,320],[2050,-90]]);
for(let y=0;y<H;y++)for(let x=840;x<W;x++){const i=y*W+x,c=g[i];if(keep(x,y)||FI[i]||y>620)continue;
  if(SNOW[i]){if(c===C.rock||c===C.forest&&y<560&&x<1700)g[i]=C.snowMt;else if([C.grass,C.dark,C.light].includes(c))g[i]=C.snowGr;else if(c===C.ground)g[i]=C.stone}
  else if(c===C.snowMt)g[i]=C.rock;else if(c===C.snowGr||c===C.snow)g[i]=noise(x,y,40,77)>.5?C.grass:C.dark}

// 4. coasts: new sea and land, then sand and shallows along them
all((x,y,c)=>x>1770&&y>330&&y<835?(c===C.sand?C.grass:c===C.shallow||c===C.pier||c===C.ship?C.water:null):null);
paint(region([[1840,420],[1900,400],[1950,470],[1935,540],[1890,600],[1840,590]]),(c,x,y)=>c===C.water?meadow(x,y):null);
paint(region([[2050,585],[1900,625],[1835,640],[1785,700],[1825,745],[1850,800],[1920,810],[2050,800]]),(c,x)=>x>1766?C.water:null);
paint(region([[-90,1090],[40,1075],[110,1020],[185,1060],[230,1150],[300,1205],[370,1185],[410,1100],[480,1030],[560,1050],[600,1140],[680,1205],[770,1190],[830,1130],[930,1170],[1080,1200],[1080,1400],[-90,1400]]),(c,x,y)=>x<OX+60?C.water:null);
all((x,y,c)=>x<1040&&y>1215?C.water:null);
for(const[x,y,a,b]of[[160,1160,24,13],[505,1165,19,28],[545,1200,9,7]])blob(x,y,a,b,C.grass,.5,x%83);
{const inBox=(x,y)=>(x<1060&&y>950)||(x>1770&&y>330&&y<835);const dw=dist(c=>c===C.water,30);
 all((x,y,c)=>{if(!inBox(x,y)||c===C.water||c===C.shallow||c===C.sand)return;const d=dw[y*W+x];return d<8+wob(x,y,38,22,301)+(x>1700?4:2)?C.sand:null});
 const dl=dist(c=>c!==C.water&&c!==C.shallow,24);all((x,y,c)=>inBox(x,y)&&c===C.water&&dl[y*W+x]<8+wob(x,y,45,18,302)?C.shallow:null)}
for(const[x,y,a,b]of[[1690,600,15,9],[1800,560,18,10],[1712,775,12,9]])blob(x,y,a,b,C.water,.5,x%71);

// 5. trails and glades of Eldergrove (only through forest)
const west=new Uint8Array(W*H);for(let i=0;i<W*H;i++)west[i]=g[i]===C.forest&&i%W<1010?1:0;
net(300,1060,340,1130,52,.68,(a,b,c)=>stroke([a,b,c],(x,y)=>2.4+noise(x,y,30,43)*1.6,(k,x,y)=>k===C.forest&&x<1100?(noise(x,y,120,41)>.5?C.dark:C.grass):null));
for(const[x,y,a,b,c]of[[600,1010,32,18,C.grass],[720,800,26,34,C.dark],[830,1040,36,20,C.grass],[880,720,34,22,C.light],[950,900,26,36,C.dark],[520,830,18,26,C.grass]])blob(x,y,a,b,(k)=>k===C.forest?c:null,.55,x%67);

// 6. the fire mountains: ridges with valleys, many small volcanoes, little lava
const fireAt=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&FI[(y|0)*W+(x|0)];
paint(FI,(c,x,y)=>LAVA[y*W+x]?(noise(x,y,26,111)>.6?C.ash:noise(x,y,20,112)>.61?C.lava:C.superHot):noise(x,y,40,113)>.7?C.superHot:null);
net(10,930,10,700,46,.72,(a,b,c)=>stroke([a,b,c],(x,y)=>2.6+noise(x,y,26,44)*3.2,(k,x,y)=>fireAt(x,y)&&k!==C.lava?C.hot:null));
const volc=(x,y,r,s)=>{blob(x,y,r+6,r+5,(c,a,b)=>fireAt(a,b)?C.ash:null,.3,s);blob(x,y,r,r*.92,(c,a,b)=>fireAt(a,b)?C.volcano:null,.4,s+1);blob(x+r*.05,y,r*.42,r*.36,C.lava,.4,s+2)};
const big=[[480,100,46],[395,62,30],[575,62,35],[425,180,28],[550,170,32],[335,140,21],[640,115,20],[500,15,24]];
const flows=[[[480,100],[420,130],[345,185],[270,190],[215,240],[140,215],[70,165],[0,185]],[[425,180],[400,260],[330,310],[335,390],[300,450],[330,540],[310,600]],[[480,100],[490,210],[470,300],[545,370],[600,420],[655,510],[700,560],[715,650]],[[550,170],[610,220],[625,285],[665,310]],[[640,115],[672,150],[655,195],[690,215]],[[575,62],[640,35],[690,60],[735,40]],[[395,62],[300,60],[240,110],[160,70],[90,60],[40,0]],[[270,190],[230,300],[170,340],[160,390]],[[545,370],[500,350],[450,370]]];
flows.forEach((p,k)=>stroke(p,(x,y)=>Math.min(1+Math.hypot(x-p[p.length-1][0],y-p[p.length-1][1])/9,Math.max(1.7,(k>6?4:7.5)-Math.hypot(x-480,y-110)/75))+noise(x,y,20,120+k)*2-.6,(c,x,y)=>fireAt(x,y)?C.lava:null));
big.forEach((v,i)=>volc(...v,130+i*5));
const small=[];for(let t=0;t<20000&&small.length<42;t++){const x=rnd()*930,y=rnd()*700,i=(y|0)*W+(x|0);if(!FI[i]||LAVA[i]||!fireAt(x-14,y)||!fireAt(x+14,y)||!fireAt(x,y+14)||small.some(v=>Math.hypot(v[0]-x,v[1]-y)<50)||g[i]===C.lava)continue;small.push([x,y]);volc(x,y,6+rnd()*rnd()*10,300+small.length*3)}
for(let n=0,t=0;n<9&&t<5000;t++){const x=rnd()*930,y=rnd()*680;if(!fireAt(x,y)||LAVA[(y|0)*W+(x|0)])continue;n++;blob(x,y,5+rnd()*5,4+rnd()*4,(c,a,b)=>fireAt(a,b)?C.lava:null,.5,500+n)}
// a narrow ridge of rock between the fire lands and the plain and the forest: 5 to about 30 tiles wide
{const d=dist((c,x,y)=>!!FI[y*W+x],50);all((x,y,c)=>{if(FI[y*W+x]||x>960||![C.forest,C.grass,C.light,C.dark].includes(c)||ROCKW[y*W+x])return;
  const w=Math.max(6,Math.min(42,17+wob(x,y,75,62,311)+wob(x,y,22,18,313)));if(d[y*W+x]<=w)return C.rock;return d[y*W+x]<=w+3&&noise(x,y,14,312)>.55?C.stone:null})}

// 7. woodcutter's clearing, moved east
for(let y=640;y<795;y++)for(let x=1480;x<1622;x++)if(get(x,y)!==C.rock)set(x,y,C.forest);
{const m=region([[1560,665],[1620,640],[1690,660],[1730,730],[1690,790],[1640,815],[1600,780],[1550,770],[1535,710]],.7);paint(m,(c,x,y)=>noise(x,y,22,320)>.68?C.forest:C.grass)}
for(let y=700;y<710;y++)for(let x=1628;x<1641;x++)set(x,y,C.house);
// existing round places get ragged edges
for(const[x,y,a,b]of[[1212,800,18,12],[1288,868,24,15],[1296,800,13,20],[1236,776,20,10],[1255,888,12,16]])blob(x,y,a,b,c=>c===C.forest||c===C.grass?C.light:null,.6,x%61);
for(const[x,y,a,b]of[[1225,822,9,13],[1290,838,8,10]])blob(x,y,a,b,c=>c===C.light?C.grass:null,.5,x%59);
for(const[x,y,a,b]of[[1545,915,20,12],[1600,950,17,13],[1575,968,12,16]])blob(x,y,a,b,c=>c===C.forest||c===C.grass?C.dark:null,.6,x%57);
for(const[x,y,a,b]of[[1050,140,26,15],[1130,160,30,12],[1165,70,24,13],[1070,68,20,12],[1204,95,14,18]]){blob(x,y,a+8,b+8,c=>c===C.snowMt?C.snowGr:null,.5,x%53);blob(x,y,a,b,c=>c===C.snowMt||c===C.snowGr||c===C.snow?C.ice:null,.5,x%53)}
for(const[x,y,a,b]of[[1100,152,12,8],[1150,72,15,7],[1048,95,9,13]])blob(x,y,a,b,c=>c===C.ice?C.snowGr:null,.5,x%47);

// 8. quarry and the lake of the ice sawer
blob(1432,428,50,36,C.stone,.6,9);blob(1562,432,52,38,C.snowGr,.55,14);blob(1566,430,40,25,C.ice,.5,15);

// 9. Driftmoor by the lake
const M=new Uint8Array(OW*H),q=[[767,687],[709,604]];for(const[a,b]of q)M[b*OW+a]=1;
while(q.length){const[x,y]=q.pop();for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=x+a,v=y+b;if(u<683||u>869||v<578||v>775||M[v*OW+u]||o(u,v)===C.wall)continue;M[v*OW+u]=1;q.push([u,v])}}
const DX=682,DY=-74,ins=(x,y)=>{const a=x-DX,b=y-DY;return a>=0&&a<OW&&b>=0&&b<H&&M[b*OW+a]};
const near=(x,y,r)=>{for(let k=0;k<20;k++){const t=k/20*Math.PI*2;for(const e of[1,.5])if(ins(Math.round(x+Math.cos(t)*r*e),Math.round(y+Math.sin(t)*r*e)))return true}return false};
const fr=[],put=[];for(let y=450;y<770;y++)for(let x=1310;x<1600;x++){if(ins(x,y)||near(x,y,2.5)||near(x,y,1.2))put.push([x,y]);else if(near(x,y,Math.max(5,14+wob(x,y,34,46,91)))&&get(x,y)!==C.water&&get(x,y)!==C.shallow)fr.push([x,y])}
for(const[x,y]of fr)set(x,y,C.grass);for(const[x,y]of put){const v=o(x-DX,y-DY);set(x,y,known.has(v)?v:C.ground)}

// 10. the rocky shore around the sailing pass
const ch=spline([[1250,1235],[1340,1205],[1400,1160],[1450,1115],[1520,1095],[1590,1108],[1650,1165],[1690,1215],[1705,1249]]);
const chan=(x,y)=>{let m=1e9;for(let i=0;i<ch.length;i+=4)m=Math.min(m,Math.hypot(ch[i][0]-x,ch[i][1]-y));return m};
paint(region([[1290,1240],[1285,1150],[1330,1080],[1310,1010],[1370,985],[1395,900],[1440,950],[1490,1010],[1530,985],[1600,1020],[1640,950],[1690,930],[1700,1010],[1770,1060],[1790,1130],[1760,1240]]),(c,x,y)=>{if([C.ground,C.house,C.pier].includes(c)||x>1772+wob(x,y,30,16,96)||(x>1750&&y>1140))return null;const n=noise(x,y,24,95);
  if(c===C.water||c===C.shallow)return chan(x,y)<20?null:n>.61?C.rock:n>.55?C.stone:null;
  return c===C.sand?(n>.5?C.stone:null):n>.59?C.rock:n<.3?C.dark:C.stone});

all((x,y,c)=>{
  if(x>1100&&x<1330&&y>755&&y<905&&(c===C.light||(c===C.ground&&x<1300&&!(y>858&&x<1150))))return C.forest;
  if(x>1080&&x<1200&&y>700&&y<884&&c===C.ground)return C.forest;
  if(x>1020&&x<1112&&y>884&&y<1000&&c===C.ground)return C.forest});
net(1180,1330,740,900,44,.8,(a,b,c)=>stroke([a,b,c],2.4,k=>k===C.forest?C.grass:null));
blob(1312,825,20,13,c=>c===C.forest?C.grass:null,.6,33);
paint(region([[800,790],[835,765],[880,780],[925,755],[950,800],[925,835],[940,880],[890,870],[860,905],[830,865],[785,850]],.8),(c,x,y)=>c===C.rock?null:noise(x,y,18,410)>.76?C.grass:C.light);
// 11. river: glacier, east under the road, then winding down to the delta
const river=[[1185,142],[1225,160],[1290,166],[1345,158],[1385,190],[1375,240],[1335,285],[1375,330],[1362,385],[1310,415],[1330,470],[1345,520],[1300,592],[1262,645],[1200,668],[1140,715],[1095,760],[1130,805],[1190,822],[1200,870],[1140,900],[1075,888],[1035,925],[1070,970],[1040,1010]];
const RW=(x,y)=>4.5+y/230;
const cross=[];{const p=spline(river);for(let i=8;i<p.length-8;i++){const[x,y]=p[i];if((x>1330&&y>205&&y<262)||(y>560&&y<875)||y>935)continue;const c=get(Math.round(x),Math.round(y));if(c!==C.ground&&!(c===C.stone&&y<200))continue;if(cross.some(k=>Math.hypot(k[0]-x,k[1]-y)<95))continue;const a=p[i-8],b=p[i+8],l=Math.hypot(b[0]-a[0],b[1]-a[1]);cross.push([x,y,-(b[1]-a[1])/l,(b[0]-a[0])/l])}}
const DELTA=region([[1035,975],[1095,1010],[1140,1060],[1215,1075],[1245,1130],[1185,1165],[1170,1225],[1090,1200],[1040,1245],[960,1215],[890,1240],[840,1190],[770,1165],[800,1105],[880,1095],[915,1040],[985,1030]],.8);
let area=0;paint(DELTA,(c,x,y)=>{if(y>1226+wob(x,y,40,26,340))return C.water;area++;const n=noise(x,y,16,55);return n>.62?C.water:n>.54?C.shallow:n<.32&&y<1170?C.forest:C.dark});
console.log('delta',area,'was ~23000 -> x',(area/23000).toFixed(2));
stroke(river,(x,y)=>RW(x,y)+3,c=>c===C.dark||c===C.grass||c===C.forest?C.shallow:null);stroke(river,RW,C.water);
for(const[b,r]of[[[[1040,1010],[975,1060],[930,1110],[860,1130],[810,1175],[790,1249]],5.5],[[[975,1060],[985,1120],[940,1170],[950,1249]],4.5],[[[1040,1010],[1055,1075],[1030,1130],[1060,1180],[1040,1249]],6],[[[1055,1075],[1110,1110],[1105,1160],[1140,1200],[1125,1249]],4.5],[[[1040,1010],[1100,1050],[1160,1090],[1200,1125],[1225,1170],[1215,1249]],5],[[[930,1110],[900,1165],[870,1200],[880,1249]],3.5]]){stroke(b,r+3,c=>c===C.water?null:C.shallow);stroke(b,r,C.water)}

// 12. roads
const road=(p,r=3.4,c=C.ground)=>stroke(p,r,k=>k===C.water||k===C.pier?null:c);
const pass=[[978,550],[1010,490],[985,425],[930,400],[915,335],[965,290],[1000,225],[960,165],[925,105],[958,50],[985,0]];
stroke(pass,(x,y)=>8+noise(x,y,34,330)*11,c=>c===C.lava?null:C.stone);road(pass,3.8);
road([[1363,613],[1350,642],[1310,658],[1262,653],[1200,700],[1120,680],[1060,625],[1015,590],[978,550]],3.8);
road([[978,550],[920,575],[860,640],[770,650],[720,745],[610,735],[540,690],[430,700],[340,790],[210,745],[110,790],[0,755]]);
road([[610,735],[640,820],[575,900],[640,1000],[720,1050],[690,1150]],2.8);road([[860,640],[900,725],[868,800],[905,880],[870,985]],2.6);road([[340,790],[300,880],[350,970],[270,1040],[285,1130]],2.8);
road([[1120,680],[1065,735],[1040,800],[1072,858],[1110,866],[1131,884]],3);disk(842,824,8,0x1e5b2a);
const hot=p=>stroke(p,3.6,(c,x,y)=>c===C.water?null:fireAt(x,y)?C.hot:C.ground);
hot([[930,395],[870,300],[800,250],[740,260],[680,360],[590,340],[520,290],[430,290],[380,350],[250,340],[190,280],[60,220],[30,330]]);hot([[680,360],[720,450],[690,530],[740,600],[725,740]]);
road([[1449,503],[1458,488],[1492,470],[1498,400],[1530,350],[1535,303]]);road([[1475,478],[1450,455]],3);road([[1495,445],[1525,436]],3);
road([[1551,613],[1590,640],[1650,655],[1690,700],[1745,680]],3.6);road([[1638,712],[1660,690],[1672,680]],2.6);
road([[1737,540],[1760,600],[1738,660],[1757,740],[1741,808]],3.6);road([[1735,300],[1728,370],[1752,430],[1722,490],[1737,540]],3.4);
road([[1450,704],[1452,720],[1432,745],[1385,750]]);
stroke([[1362,613],[1345,612],[1326,611]],4.5,C.pier);
const bridge=(x,y,dx,dy,l)=>{for(let s=-l;s<=l;s++)disk(x+dx*s,y+dy*s,3.6,C.pier)};
bridge(1256,653,1,.05,15);for(const[x,y,a,b]of cross)bridge(x,y,a,b,RW(x,y)+7);console.log(cross.map(c=>c.slice(0,2).map(Math.round)));

// ---- points of interest ----
// kind: L landmark, D danger (a lair), P a place with people, S secret, O already in the game
const POI=[
['ELDERGROVE',[
 [560,900,'L','Lumber Camp','three empty huts, moved here because the town took its old place','O'],
 [1040,662,'L','The Ruin','broken walls around a stone floor','O'],
 [842,824,'L','The Ancient Tree','the sleeping giant in its grove','O'],
 [750,985,'P','The Witch\'s Hut','a crooked hut with a kettle and a herb garden'],
 [455,655,'L','Mushroom Hollow','mushrooms as big as trees, with small lights'],
 [985,835,'L','The Fallen Giant','a hollow trunk, so big that you walk through it'],
 [700,860,'D','The Webwood','trees wrapped in webs: nest of the Giant Spiders'],
 [905,700,'S','The Moonwell','a still, glowing pool between old stones'],
 [955,960,'D','Seat of the Guardian','a ring of mossy stones, home of the Forest Guardian'],
 [1262,935,'L','The Forgotten Graves','leaning gravestones and an open crypt'],
 [1290,770,'D','Goblin Village','tents, totems and a big fire'],
 [420,1010,'D','The Boar Wallow','a churned up mud pit of the Dire Boars'],
 [775,745,'L','The Scorched Grove','black trunks and ash, where the fire came in'],
 [1235,1030,'P','The Treehouses','hunters live here, with bridges between the trees'],
]],
['DRIFTMOOR COAST AND THE BEACHES',[
 [1822,975,'P','Fishing Village','five houses, a square and a broken pier','O'],
 [1850,1190,'S','Pirate Outpost','four empty huts and a ship on the island','O'],
 [1928,457,'L','The Lighthouse','on the headland, seen from far away'],
 [1800,455,'P','The Windmill Farm','a mill, fields, hay and a scarecrow'],
 [1855,655,'L','The Whale Bones','ribs as high as a house, on the beach'],
 [1720,575,'L','The Stone Circle','standing stones by a small pool'],
 [1785,745,'L','The Sunken Harbour','rotten posts and a ship that lies half under water'],
 [1893,890,'D','The Tide Pools','pools full of crabs, starfish and shells'],
 [1690,840,'P','The Old Inn','halfway the coast road, with a stable'],
 [1665,1000,'L','The Gallows Tree','a dead tree on the dark moor, full of crows'],
 [100,1010,'P','The Net Mender','a lonely hut with a rowing boat, in the far west'],
 [500,1165,'S','Castaway Island','a raft, a hut of palm leaves and a signal fire'],
 [160,1160,'S','Treasure Island','a cross in the sand between three palm trees'],
 [455,1062,'L','The Broken Galleon','a big wreck in the quiet bay'],
]],
['ROCKY SHORE',[
 [1700,1105,'L','The Cape','with the lamps that lead ships through the pass','O'],
 [1712,1185,'S','Smugglers\' Cave','barrels and chests behind a narrow gap'],
 [1530,985,'L','The Old Watchtower','a broken tower with a view over the pass'],
 [1340,1165,'D','Sirens\' Rock','a rock at the entrance of the pass, with wrecks around it'],
]],
['DELTA MARSH',[
 [985,1085,'P','The Stilt Village','huts on poles with walkways over the water'],
 [905,1145,'L','The Sunken Temple','pillars and stairs that go down into the marsh'],
 [1165,1120,'D','Crocodile Bank','a sandbank where the Marsh Crocodiles lie in the sun'],
 [1075,1195,'D','The Kraken\'s Deep','a dark hole at the mouth of the river'],
]],
['THE GREAT PLAIN (quiet)',[
 [75,560,'L','The Lone Oak','one huge tree in the open grass'],
 [205,905,'L','The Sleeping Stones','a row of old stones, half in the ground'],
 [250,800,'P','The Nomad Camp','round tents, horses and a fire, by the road'],
]],
['STONECROWN (quiet)',[
 [1052,310,'L','Abandoned Mine','a tunnel into the rock with wooden frames','O'],
 [1380,237,'L','Mountain Lake','the river runs through it','O'],
 [985,515,'L','The Pass Gate','a broken gate of two towers over the road'],
 [860,455,'D','Hall of the Mountain King','a gate of the dwarves, cut out of the mountain'],
 [850,110,'D','Thunder Peak','a bare top with the nest of the Thunderbird'],
]],
['FROSTPEAK',[
 [1110,115,'L','The Glacier','the source of the river','O'],
 [1520,163,'L','The Fortress','broken walls, four towers and a keep','O'],
 [1842,85,'D','The Dragon\'s Nest','a crater of hot floor with lava','O'],
 [1225,45,'L','The Crystal Cave','a cave of blue ice crystals'],
 [1690,55,'L','The Mammoth Graveyard','tusks and bones in the snow'],
 [1895,220,'D','The Giant\'s Throne','a seat of ice, made for a Frost Giant'],
 [1290,232,'S','The Hot Spring','warm water, steam and green grass in the snow'],
 [1545,515,'D','The Archers\' Lookout','a camp of the Frost Archers, above the town'],
]],
['FIRE LANDS',[
 [165,300,'L','The Obsidian Spires','black, sharp pillars of glass'],
 [245,425,'L','The Geyser Field','holes that spit steam and fire'],
 [590,350,'L','The Old Forge','a forge of the dwarves that still burns'],
 [60,255,'L','The Dragon Bones','a skeleton as long as a street'],
 [715,235,'D','The Phoenix Nest','burning branches on a high ledge'],
 [690,600,'L','The Burnt Village','walls and chimneys, all that is left of it'],
]],
['LAVA LANDS',[
 [525,232,'D','The Titan\'s Arena','a floor of black glass, home of the Inferno Titan'],
 [365,190,'D','The Sleeping Colossus','a mountain that breathes'],
 [425,18,'S','The Obsidian Altar','behind the great volcanoes, nobody knows who made it'],
]]];
const WALK=new Set([C.grass,C.dark,C.light,C.ground,C.stone,C.sand,C.shallow,C.pier,C.snow,C.snowGr,C.hot,C.superHot,C.ice,C.gate]);
const flood=()=>{const m=new Uint8Array(W*H),q=[613*W+1449];m[q[0]]=1;while(q.length){const i=q.pop(),x=i%W;for(const j of[x?i-1:-1,x<W-1?i+1:-1,i-W,i+W])if(j>=0&&j<W*H&&!m[j]&&WALK.has(g[j])){m[j]=1;q.push(j)}}return m};
const FLOOR=n=>n.startsWith('FIRE')||n.startsWith('LAVA')?C.hot:n.startsWith('FROST')?C.snowGr:n.startsWith('STONE')||n.startsWith('ROCKY')?C.stone:n.startsWith('DELTA')?C.dark:C.grass;
const ISLAND=new Set(['Pirate Outpost','Mountain Lake']);
// what a path may cross, and what it makes of it: walkways in the marsh, sandbanks in the sea, cooled lava
const CROSS=(area,name)=>area.startsWith('DELTA')?[C.water,C.pier]:/Island/.test(name)?[C.water,C.shallow]:/FIRE|LAVA/.test(area)?[C.lava,C.stone]:[-9,-9];
const FIXED=new Set([C.water,C.shallow,C.lava,C.house,C.wall,C.pier,C.ground,C.ice]);
let num=0;const report=[];
for(const[area,list]of POI)for(const p of list){num++;p.n=num;const[x,y,,name,,old]=p;
  if(!old&&!ISLAND.has(name)){const f=FLOOR(area),s=(x*7+y)%97;blob(x,y,17+(x%7),13+(y%6),c=>FIXED.has(c)||WALK.has(c)?null:f,.6,s)}}
const LAIRS=[];{
// ---- every point of interest, built of tiles ----
const BUILT=new Uint8Array(W*H);// what people built or a place needs: later steps leave it alone
const put=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(get(x,y)<0)return;set(x,y,c);BUILT[y*W+x]=1};
const R=(x,y,w,h,c)=>{for(let b=0;b<h;b++)for(let a=0;a<w;a++)put(x+a,y+b,c)};
const LQ=new Set([C.water,C.shallow,C.lava]);
const dry=c=>k=>LQ.has(k)||k===C.house||k===C.wall||k===C.pier?null:c;
const noRoad=c=>k=>k===C.ground||LQ.has(k)||k===C.house||k===C.wall||k===C.pier?null:c;
const patch=(x,y,a,b,c,rough=.6)=>blob(x,y,a,b,typeof c==='function'?c:noRoad(c),rough,Math.abs(x*7+y*3)%991);
const yard=(x,y,a,b)=>patch(x,y,a,b,dry(C.ground),.5);
const boulder=(x,y,r,c=C.rock)=>{for(let b=-r-1;b<=r+1;b++)for(let a=-r-1;a<=r+1;a++)if(Math.hypot(a,b)+wob(x+a,y+b,4,1.2,77)<r&&get(Math.round(x+a),Math.round(y+b))!==C.ground)put(x+a,y+b,c)};
const ring=(x,y,rx,ry,n,r,c,skip=[])=>{for(let i=0;i<n;i++){if(skip.includes(i))continue;const t=i/n*Math.PI*2+hash(i,x,3)*.25;boulder(x+Math.cos(t)*rx*(.92+hash(i,y,4)*.16),y+Math.sin(t)*ry*(.92+hash(i,y,5)*.16),r,c)}};
const strew=(x,y,rx,ry,n,r,c)=>{for(let i=0,k=0;k<n&&i<n*20;i++){const a=(hash(i,x,11)-.5)*2,b=(hash(i,y,12)-.5)*2;if(a*a+b*b>1)continue;k++;boulder(x+a*rx,y+b*ry,r*(.7+hash(i,x+y,13)*.6),c)}};
const walls=(x,y,w,h,c,t=2,gone=.3)=>{for(let b=0;b<h;b++)for(let a=0;a<w;a++)if((a<t||b<t||a>=w-t||b>=h-t)&&noise(x+a,y+b,7,81)>gone)put(x+a,y+b,c)};
const line=(p,r,c)=>{for(const[x,y]of spline(p))for(let b=-Math.ceil(r);b<=r;b++)for(let a=-Math.ceil(r);a<=r;a++)if(a*a+b*b<=r*r)put(x+a,y+b,c)};
const lane=(p,r=2.4)=>stroke(p,r,k=>k===C.water||k===C.pier||k===C.house||k===C.wall||k===C.lava?null:C.ground);
const B={
'Lumber Camp'(x,y){patch(x,y,30,22,C.grass);yard(x,y,17,11);R(x-20,y-13,11,8,C.house);R(x+7,y-14,10,8,C.house);R(x+12,y+6,9,8,C.house);R(x-16,y+8,8,2,C.wall);R(x-15,y+12,8,2,C.wall)},
'The Witch\'s Hut'(x,y){patch(x,y,24,19,C.dark);yard(x,y+4,9,6);R(x-5,y-9,9,8,C.house);R(x+5,y-6,3,4,C.house);for(let i=0;i<3;i++)R(x+11,y-6+i*5,9,2,C.light);patch(x-14,y+6,5,4,C.water)},
'Mushroom Hollow'(x,y){patch(x,y,26,19,C.dark);for(const[a,b]of[[-14,-6],[-3,8],[9,-8],[16,5],[-13,9]]){patch(x+a,y+b,6,5,C.light,.4);boulder(x+a,y+b,2.2,C.forest)}},
'The Fallen Giant'(x,y){patch(x,y,34,15,C.grass);line([[x-25,y-9],[x+24,y-3]],1.6,C.wall);line([[x-25,y+1],[x+24,y+7]],1.6,C.wall);line([[x-27,y-4],[x+26,y+2]],2.2,C.ground);strew(x+27,y+2,5,8,4,1.4,C.forest)},
'The Webwood'(x,y){patch(x,y,34,27,C.dark);strew(x,y,29,22,17,2.6,C.forest);patch(x,y,8,6,C.ground,.6)},
'The Moonwell'(x,y){patch(x,y,22,18,C.light);patch(x,y,9,7,C.shallow,.5);patch(x,y,6,4,()=>C.water,.4);ring(x,y,15,12,9,1.7,C.rock,[2,6])},
'Seat of the Guardian'(x,y){patch(x,y,29,23,C.grass);patch(x,y,17,14,C.light);ring(x,y,20,16,10,2.6,C.rock,[1,6]);patch(x,y-2,5,4,C.stone,.4)},
'The Forgotten Graves'(x,y){patch(x,y,27,21,C.dark);for(let r=0;r<3;r++)for(let i=0;i<6;i++)if(hash(r,i,21)>.22)R(x-18+i*6,y-4+r*7,2,3,C.stone);R(x-4,y-17,14,2,C.rock);R(x-4,y-15,2,7,C.rock);R(x+8,y-15,2,7,C.rock);R(x-2,y-15,10,7,C.stone)},
'Goblin Village'(x,y){patch(x,y,36,28,C.grass);yard(x,y,17,13);for(const[a,b]of[[-24,-9],[-11,-20],[7,-19],[20,-8],[19,9],[2,16],[-17,13]])R(x+a,y+b,7,6,C.house);line([[x-33,y-6],[x-30,y-19],[x-19,y-26]],.8,C.wall);line([[x+16,y+22],[x+29,y+17],[x+33,y+3]],.8,C.wall)},
'The Boar Wallow'(x,y){patch(x,y,28,20,C.grass);yard(x,y,18,12);for(const[a,b]of[[-7,-2],[5,3],[-1,7]])patch(x+a,y+b,5,3,()=>C.shallow,.5)},
'The Scorched Grove'(x,y){patch(x,y,28,18,C.dark);patch(x,y,20,12,dry(C.ground),.7);strew(x,y,22,13,13,1.2,C.wall);for(const[a,b]of[[-10,-4],[7,2],[-2,7]])patch(x+a,y+b,3,3,()=>C.hot,.5)},
'The Treehouses'(x,y){patch(x,y,30,23,C.grass);const T=[[-20,-9],[1,-15],[15,1],[-7,7]];for(const[a,b]of T){R(x+a-4,y+b-4,10,9,C.pier);R(x+a-2,y+b-3,6,5,C.house)}for(let i=0;i<3;i++)line([[x+T[i][0]+1,y+T[i][1]+3],[x+T[i+1][0]+1,y+T[i+1][1]+3]],1.2,C.pier);strew(x,y-3,24,17,7,2,C.forest)},
'The Lighthouse'(x,y){patch(x,y,17,14,C.stone);disk(x,y-3,5,(c,a,b)=>{BUILT[b*W+a]=1;return C.house});R(x-13,y+3,9,6,C.house);strew(x+8,y+6,7,6,5,1.6,C.rock)},
'The Windmill Farm'(x,y){patch(x,y,42,31,C.grass);disk(x-4,y-15,5.5,(c,a,b)=>{BUILT[b*W+a]=1;return C.house});R(x+10,y-20,14,9,C.house);R(x-24,y-19,9,8,C.house);yard(x,y-4,14,6);for(let i=0;i<5;i++){R(x-31,y+6+i*4,26,2,i%2?C.light:C.ground);R(x+4,y+6+i*4,24,2,i%2?C.ground:C.light)}for(let i=0;i<61;i+=1)if(i%23>4)put(x-32+i,y+27,C.wall)},
'The Whale Bones'(x,y){patch(x,y,22,13,dry(C.sand));for(let i=0;i<7;i++){const h=9-Math.abs(i-3)*1.5;for(const s of[-1,1])line([[x-15+i*4.6,y+s*3],[x-14+i*4.6,y+s*h]],.7,C.stone)}line([[x-19,y],[x+16,y]],.8,C.stone);boulder(x+21,y,3,C.stone)},
'The Stone Circle'(x,y){patch(x,y,24,19,C.light);ring(x,y,16,13,11,2,C.rock,[3,8]);patch(x,y,4,3,C.stone,.4)},
'The Sunken Harbour'(x,y){for(const[a,b,l]of[[-4,-12,38],[-2,8,30]])for(let i=0;i<l;i++)if(noise(x+a+i,y+b,9,83)>.38)R(x+a+i,y+b,1,3,C.pier);R(x+18,y-4,19,5,C.ship);R(x+21,y-6,11,2,C.ship);strew(x-8,y,7,12,5,1.5,C.rock)},
'The Tide Pools'(x,y){patch(x,y,15,24,dry(C.sand));for(const[a,b,r]of[[-6,-12,5],[4,-4,6],[-5,6,5],[4,14,5]]){patch(x+a,y+b,r+1,r-1,()=>C.shallow,.5);patch(x+a,y+b,r-3,r-3,()=>C.water,.4)}strew(x,y,13,21,9,1.5,C.rock)},
'The Old Inn'(x,y){patch(x,y,30,21,C.grass);yard(x,y+4,18,8);R(x-13,y-13,19,11,C.house);R(x+11,y-10,12,7,C.house);line([[x-26,y+15],[x-8,y+17]],.8,C.wall);line([[x+9,y+17],[x+25,y+13]],.8,C.wall)},
'The Gallows Tree'(x,y){patch(x,y,22,17,C.dark);patch(x,y,7,5,dry(C.ground),.5);boulder(x,y-1,2.6,C.forest);strew(x,y,18,13,5,1.3,C.stone)},
'The Net Mender'(x,y){patch(x,y,19,12,C.sand);R(x-9,y-8,10,8,C.house);line([[x+6,y+2],[x+6,y+24]],1.2,C.pier);R(x+9,y+17,3,8,C.ship)},
'Castaway Island'(x,y){R(x-4,y-5,6,5,C.house);strew(x,y,10,18,5,1.4,C.forest);patch(x+2,y+8,3,2,dry(C.stone),.3)},
'Treasure Island'(x,y){strew(x,y-3,14,8,4,1.6,C.forest);for(let i=-3;i<=3;i++){R(x+i,y+i,2,1,C.ground);R(x-i,y+i,2,1,C.ground)}},
'The Broken Galleon'(x,y){patch(x,y-3,24,12,dry(C.sand));line([[x-22,y+1],[x-6,y-3]],4,C.ship);line([[x+4,y+3],[x+21,y+9]],4,C.ship);strew(x,y+2,9,8,5,1,C.pier)},
'The Cape'(){},'Fishing Village'(){},'Pirate Outpost'(){},'The Ancient Tree'(){},'The Ruin'(x,y){strew(x,y,26,18,6,1.6,C.rock)},
'Smugglers\' Cave'(x,y){patch(x,y,19,15,()=>C.rock,.5);patch(x,y,11,8,()=>C.stone,.5);R(x-6,y-4,3,3,C.wall);R(x-2,y-5,3,3,C.wall);R(x+4,y+1,4,3,C.wall)},
'The Old Watchtower'(x,y){patch(x,y,22,17,()=>C.stone);disk(x,y,9,(c,a,b)=>{const d=Math.hypot(a-x,b-y);if(d<6.4||(a>x+3&&b>y-2)||noise(a,b,6,84)<.3)return C.stone;BUILT[b*W+a]=1;return C.rock});strew(x+12,y+9,9,6,7,1.4,C.rock)},
'Sirens\' Rock'(x,y){patch(x,y,17,12,()=>C.stone);strew(x,y+8,18,9,8,2,C.rock);line([[x-22,y+10],[x-11,y+14]],2.6,C.ship);line([[x+14,y+13],[x+24,y+8]],2.6,C.ship)},
'The Stilt Village'(x,y){patch(x,y,30,22,c=>c===C.forest?C.dark:null);const T=[[-24,-10],[-7,-15],[11,-10],[-18,8],[1,3],[18,8]];for(const[a,b]of T){R(x+a-2,y+b-2,12,11,C.pier);R(x+a+1,y+b-1,7,6,C.house)}for(const[a,b]of[[0,1],[1,2],[3,4],[4,5],[1,4]])line([[x+T[a][0]+4,y+T[a][1]+7],[x+T[b][0]+4,y+T[b][1]+7]],1.4,C.pier)},
'The Sunken Temple'(x,y){for(let b=-14;b<15;b++)for(let a=-19;a<20;a++){const n=noise(x+a,y+b,13,85);put(x+a,y+b,n>.6?C.shallow:C.stone)}for(let a=-15;a<=14;a+=7)for(const b of[-10,8])if(hash(a+x,b,22)>.2)R(x+a,y+b,3,3,C.rock);R(x-5,y-5,10,8,C.rock);R(x-3,y-2,6,5,C.water)},
'Crocodile Bank'(x,y){patch(x,y,24,14,()=>C.shallow);patch(x,y,18,9,()=>C.sand);strew(x,y,15,8,3,1.5,C.stone)},
'The Kraken\'s Deep'(x,y){patch(x,y,25,19,()=>C.shallow);patch(x,y+1,16,11,()=>C.water,.5);ring(x,y,20,15,8,1.8,C.rock,[1,4])},
'The Lone Oak'(x,y){patch(x,y,27,21,C.light);patch(x,y,8,7,()=>C.forest,.6);for(const[a,b]of[[-12,4],[11,-5],[5,12]])patch(x+a,y+b,3,2,dry(C.ground),.5)},
'The Sleeping Stones'(x,y){patch(x,y,34,17,C.light);for(let i=0;i<8;i++)boulder(x-26+i*7.4,y+Math.sin(i*.9)*6,i%3?2.4:3.3)},
'The Nomad Camp'(x,y){patch(x,y,30,22,C.light);yard(x,y,11,8);for(const[a,b,r]of[[-19,-7,4.4],[-7,-15,3.6],[9,-14,4.4],[20,-3,3.6],[12,12,4.4],[-13,11,3.6]])disk(x+a,y+b,r,(c,u,v)=>{BUILT[v*W+u]=1;return C.house});line([[x+25,y+8],[x+33,y+4],[x+37,y-6]],.8,C.wall)},
'Abandoned Mine'(){},'Mountain Lake'(){},'The Glacier'(){},'The Fortress'(){},'The Dragon\'s Nest'(){},
'The Pass Gate'(x,y){let l=1e9,r=0;for(let a=-40;a<=40;a++)if(get(x+a,y)===C.ground){l=Math.min(l,x+a);r=Math.max(r,x+a)}patch((l+r)/2,y,24,13,C.stone);R(l-15,y-5,12,11,C.rock);R(l-12,y-2,6,5,C.stone);R(r+4,y-5,12,11,C.rock);R(r+7,y-2,6,5,C.stone);R(l-3,y-2,2,5,C.rock);strew(r+8,y+11,9,4,5,1.5,C.rock)},
'Hall of the Mountain King'(x,y){patch(x,y+6,30,19,C.stone);R(x-23,y-28,46,25,C.rock);R(x-17,y-24,34,17,C.stone);R(x-4,y-8,9,7,C.stone);for(const a of[-13,-6,5,12])for(const b of[-20,-12])R(x+a,y+b,2,2,C.rock);R(x-3,y-24,7,4,C.house);for(const a of[-13,12]){R(x+a,y+4,3,3,C.rock);R(x+a,y+13,3,3,C.rock)}},
'Thunder Peak'(x,y){patch(x,y,29,22,()=>C.stone);ring(x,y,22,16,9,2.6,C.rock,[2,3]);patch(x,y,9,7,()=>C.ground,.4);ring(x,y,9,7,11,1,C.wall,[2,3])},
'The Crystal Cave'(x,y){patch(x,y,25,17,()=>C.snowMt,.4);patch(x,y,19,12,()=>C.ice,.6);strew(x,y,15,9,9,1.7,C.snowMt)},
'The Mammoth Graveyard'(x,y){patch(x,y,34,20,()=>C.snowGr);for(const[a,b]of[[-18,-5],[2,4],[17,-6]]){for(let i=0;i<5;i++)for(const s of[-1,1])line([[x+a-6+i*3,y+b+s*2],[x+a-6+i*3+1,y+b+s*6]],.5,C.stone)}patch(x-8,y+10,7,4,()=>C.snow);patch(x+20,y+8,8,4,()=>C.snow)},
'The Giant\'s Throne'(x,y){patch(x,y,29,23,()=>C.snowGr);patch(x,y,17,12,()=>C.ice);R(x-8,y-12,17,4,C.rock);R(x-8,y-8,4,9,C.rock);R(x+5,y-8,4,9,C.rock);R(x-4,y-8,9,8,C.stone)},
'The Hot Spring'(x,y){patch(x,y,25,18,()=>C.grass);patch(x,y,12,8,()=>C.shallow);patch(x,y,6,4,()=>C.water,.4);ring(x,y,16,11,7,1.8,C.rock,[1,4])},
'The Archers\' Lookout'(x,y){patch(x,y,22,18,c=>c===C.grass||c===C.ground?null:C.snowGr);for(const[a,b]of[[-13,-8],[3,-12],[-8,5]])R(x+a,y+b,7,6,C.house);line([[x-6,y+15],[x+8,y+14],[x+17,y+6]],.8,C.wall)},
'The Obsidian Spires'(x,y){patch(x,y,33,26,()=>C.hot);strew(x,y,28,21,20,2.3,C.rock)},
'The Geyser Field'(x,y){patch(x,y,32,24,()=>C.hot);for(let i=0;i<9;i++){const a=(hash(i,x,31)-.5)*48,b=(hash(i,y,32)-.5)*32;patch(x+a,y+b,4,3,()=>i%3?C.superHot:C.shallow,.5)}},
'The Old Forge'(x,y){patch(x,y,29,22,()=>C.hot);R(x-18,y-13,36,25,C.stone);walls(x-18,y-13,36,25,C.rock,3,.26);R(x-10,y-6,20,4,C.lava);R(x-3,y-6,5,4,C.stone);R(x+6,y+3,7,5,C.house);R(x-4,y+9,9,4,C.stone)},
'The Dragon Bones'(x,y){patch(x,y,36,21,()=>C.hot);line([[x-30,y+7],[x-15,y-2],[x+3,y+2],[x+21,y-5]],1.1,C.stone);for(let i=0;i<8;i++){const u=x-18+i*4.6,v=y+Math.sin(i*.8+3)*2;for(const s of[-1,1])line([[u,v+s*2],[u+1.5,v+s*(9-Math.abs(i-4))]],.6,C.stone)}boulder(x+27,y-7,4.5,C.stone)},
'The Phoenix Nest'(x,y){patch(x,y,28,21,()=>C.hot);patch(x,y,8,6,()=>C.superHot,.4);ring(x,y,12,9,15,1.2,C.wall,[3,4,10,11]);ring(x,y,23,17,9,2.2,C.rock,[2,6])},
'The Burnt Village'(x,y){patch(x,y,37,29,()=>C.hot);patch(x,y,21,15,()=>C.ground);for(const[a,b,w,h]of[[-29,-16,13,10],[-8,-21,12,9],[12,-17,13,11],[17,3,12,10],[-3,11,13,10],[-27,5,12,10]]){R(x+a,y+b,w,h,C.ground);walls(x+a,y+b,w,h,C.rock,2,.42)}},
'The Titan\'s Arena'(x,y){patch(x,y,33,26,()=>C.stone);ring(x,y,27,21,13,2.6,C.rock,[2,8]);for(const[a,b]of[[-15,-9],[14,10],[16,-8]])patch(x+a,y+b,4,3,()=>C.lava,.5)},
'The Sleeping Colossus'(x,y){patch(x,y,33,25,()=>C.hot);patch(x,y,14,10,()=>C.rock,.5);for(const[a,b]of[[-16,-9],[15,-9],[-15,10],[16,9]])boulder(x+a,y+b,3.4);line([[x-8,y-2],[x,y+2],[x+8,y-3]],1,C.lava)},
'The Obsidian Altar'(x,y){patch(x,y,22,13,()=>C.hot);R(x-9,y-6,18,13,C.stone);for(const[a,b]of[[-8,-5],[5,-5],[-8,3],[5,3]])R(x+a,y+b,3,3,C.rock);R(x-2,y-2,5,4,C.house)},
};
for(const[,list]of POI)for(const[x,y,,name]of list){if(!B[name])throw new Error(name);B[name](x,y)}

// sandbanks to two islands, that wind and are wide and narrow in turn
for(const[b,k]of[[[[388,1150],[408,1186],[440,1196],[452,1166],[474,1150],[492,1166]],421],[[[182,1098],[206,1118],[196,1140],[172,1134],[162,1152]],422]])stroke(b,(x,y)=>2.5+noise(x,y,16,k)*8,c=>c===C.water?C.shallow:null);
// every place can be reached: a winding path to the nearest trail when there is none
for(const[area,list]of POI)for(const p of list){const[x,y,,name]=p;if(ISLAND.has(name))continue;const m=flood();
  let near=false;for(let b=-9;b<=9;b++)for(let a=-9;a<=9;a++)if(m[(y+b)*W+x+a])near=true;if(near)continue;
  const from=new Int32Array(W*H).fill(-1),q=[y*W+x];from[q[0]]=q[0];let end=-1;
  for(let h=0;h<q.length;h++){const i=q[h],u=i%W;if(m[i]){end=i;break}for(const j of[u?i-1:-1,u<W-1?i+1:-1,i-W,i+W])if(j>=0&&j<W*H&&from[j]<0&&(g[j]===CROSS(area,name)[0]||![C.water,C.lava,C.volcano,C.house,C.wall].includes(g[j]))){from[j]=i;q.push(j)}}
  if(end<0){report.push(name+' UNREACHABLE');continue}
  const path=[];for(let i=end;;i=from[i]){path.push([i%W,(i/W)|0]);if(from[i]===i)break}
  const pts=path.filter((_,k)=>k%26===0||k===path.length-1).map(([a,b],k,l)=>k===0||k===l.length-1?[a,b]:[a+wob(a,b,20,12,401),b+wob(a,b,20,12,402)]);
  const f=FLOOR(area);stroke(pts.length>1?pts:[path[0],[x,y]],(a,b)=>2.6+noise(a,b,20,403)*1.8,c=>c===CROSS(area,name)[0]?CROSS(area,name)[1]:FIXED.has(c)||WALK.has(c)?null:f);report.push(name+' path '+path.length)}
{const m=flood();for(const[,list]of POI)for(const[x,y,,name]of list){let ok=false;for(let b=-12;b<=12;b++)for(let a=-12;a<=12;a++)if(m[(y+b)*W+x+a])ok=true;if(!ok)report.push('NOT REACHED '+name)}}
console.log(report.join('\n'));

// ---- no trail leads to nothing ----
// A trail that ends is joined to another one, taken away when it is short, or gets the lair of one kind of creature.
const block=c=>!WALK.has(c)&&c!==0x8a5a2b;
const CARVE=new Set([C.forest,C.rock,C.snowMt,C.ash]);
const areaOf=(x,y)=>{const n={};for(let b=-30;b<=30;b+=3)for(let a=-30;a<=30;a+=3){const c=get(x+a,y+b);const k=c===C.forest?'forest':c===C.rock||c===C.stone?'rock':c===C.snowMt||c===C.snowGr||c===C.snow?'snow':c===C.ash||c===C.hot||c===C.superHot||c===C.lava||c===C.volcano?'fire':null;if(k)n[k]=(n[k]||0)+1}let m='forest',v=0;for(const k in n)if(n[k]>v){v=n[k];m=k}return m};
const SOLID={forest:C.forest,rock:C.rock,snow:C.snowMt,fire:C.ash};
const NEW={forest:['Wyvern'],rock:['Basilisk','Griffin','Cave Bear','Burrower','Djinn','Tempest Lord'],snow:['Sabertooth','Ice Golem'],fire:['Hellhound','Ember Wyrm','Obsidian Knight','Salamander','Lava Serpent']};
const OLD={forest:['Elder Ent','Wolf','Ent'],rock:['Mountain Troll','Stone Golem','Harpy'],snow:['Snow Leopard','Storm Spirit','Yeti'],fire:['Magma Golem','Fire Elemental','Lava Gollum']};
const TARGET=[];for(const[,l]of POI)for(const p of l)TARGET.push([p[0],p[1],44]);
TARGET.push([1449,612,120],[1432,440,60],[1562,432,60],[1635,715,45],[1570,850,80],[1325,612,50],[985,0,40],[0,755,40]);
const field=test=>{const d=new Uint8Array(W*H).fill(255);let q=[];for(let i=0;i<W*H;i++)if(test(g[i])){d[i]=0;q.push(i)}for(let n=1;n<=60&&q.length;n++){const z=[];for(const i of q){const x=i%W;for(const j of[x?i-1:-1,x<W-1?i+1:-1,i-W,i+W])if(j>=0&&j<W*H&&d[j]===255){d[j]=n;z.push(j)}}q=z}return d};
const roomy=()=>{const w=new Uint8Array(W*H);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;let o=1;for(let b=-1;b<=1&&o;b++)for(let a=-1;a<=1;a++)if(block(g[i+b*W+a])){o=0;break}w[i]=o}return w};
const wideFlood=()=>{const w=roomy(),m=new Uint8Array(W*H),q=[640*W+1449];if(!w[q[0]])for(let i=0;i<W*H;i++)if(w[i]&&Math.hypot(i%W-1449,(i/W|0)-613)<40){q[0]=i;break}m[q[0]]=1;while(q.length){const i=q.pop();for(const j of[i-1,i+1,i-W,i+W])if(w[j]&&!m[j]){m[j]=1;q.push(j)}}return m};
const thin=()=>{const s=wideFlood();let act=[];for(let i=0;i<W*H;i++)if(s[i])act.push(i);const D=[-W,-W+1,1,W+1,W,W-1,-1,-W-1];
  for(let ch=1;ch;){ch=0;for(const st of[0,1]){const del=[];for(const i of act){if(!s[i])continue;if(s[i-W]&s[i-W+1]&s[i+1]&s[i+W+1]&s[i+W]&s[i+W-1]&s[i-1]&s[i-W-1])continue;let n=0,t=0;const v=[s[i-W],s[i-W+1],s[i+1],s[i+W+1],s[i+W],s[i+W-1],s[i-1],s[i-W-1]];for(let k=0;k<8;k++){n+=v[k];if(!v[k]&&v[(k+1)%8])t++}
    if(n<2||n>6||t!==1)continue;if(st?(v[0]&&v[2]&&v[6])||(v[0]&&v[4]&&v[6]):(v[0]&&v[2]&&v[4])||(v[2]&&v[4]&&v[6]))continue;del.push(i)}for(const i of del)s[i]=0;ch+=del.length}
    if(ch)act=act.filter(i=>s[i])}return s};
const ends=()=>{const s=thin(),D=[-W,1,W,-1,-W+1,W+1,W-1,-W-1],dt=field(block),out=[];
  const cross=i=>{const z=[-W,-W+1,1,W+1,W,W-1,-1,-W-1].map(d=>s[i+d]);let t=0;for(let k=0;k<8;k++)if(!z[k]&&z[(k+1)%8])t++;return t};
  // the bumps at the edge of a glade are no trails
  for(let k=0;k<4;k++)for(let i=W;i<W*H-W;i++){if(!s[i]||D.filter(d=>s[i+d]).length!==1)continue;const p=[i],seen=new Set(p);let c=i,j=false;while(p.length<62){const nx=D.map(d=>c+d).filter(q=>s[q]&&!seen.has(q));if(!nx.length)break;c=nx[0];seen.add(c);if(cross(c)>2){j=true;break}p.push(c)}if(j&&p.length<dt[c]+7)for(const q of p)s[q]=0}
  for(let i=W;i<W*H-W;i++){if(!s[i])continue;if(D.filter(d=>s[i+d]).length!==1)continue;
    const p=[i];let prev=new Set([i]),cur=i;for(;;){const nx=D.map(d=>cur+d).filter(j=>s[j]&&!prev.has(j));if(!nx.length)break;const deg=(()=>{const z=[-W,-W+1,1,W+1,W,W-1,-1,-W-1].map(d=>s[nx[0]+d]);let t=0;for(let k=0;k<8;k++)if(!z[k]&&z[(k+1)%8])t++;return t})();p.push(nx[0]);prev.add(nx[0]);cur=nx[0];if(deg>2&&p.length>3)break}
    const narrow=p.filter(j=>dt[j]<9).length,x=i%W,y=i/W|0;
    if(narrow<9||p.length-dt[cur]<9)continue;
    if(TARGET.some(([a,b,r])=>Math.hypot(a-x,b-y)<r)||LAIRS.some(l=>Math.hypot(l[0]-x,l[1]-y)<26))continue;
    let sea=0;for(let b=-6;b<=6;b++)for(let a=-6;a<=6;a++)if(get(x+a,y+b)===C.sand)sea++;if(sea>25)continue;
    out.push({x,y,p,dt,len:p.length,junction:cur})}return out};
const floorAt=(x,y,ar)=>{const n={};for(let b=-5;b<=5;b++)for(let a=-5;a<=5;a++){const c=get(x+a,y+b);if(WALK.has(c)&&c!==C.pier&&c!==C.shallow&&c!==C.sand)n[c]=(n[c]||0)+1}const e=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];return e?+e[0]:{forest:C.grass,rock:C.stone,snow:C.snowGr,fire:C.hot}[ar]};
const join=(e,max)=>{const near=new Uint8Array(W*H),s0=e.y*W+e.x;let q=[s0];near[s0]=1;for(let n=0;n<75;n++){const z=[];for(const i of q)for(const j of[i-1,i+1,i-W,i+W])if(j>=0&&j<W*H&&!near[j]&&!block(g[j])){near[j]=1;z.push(j)}q=z}
  const from=new Map([[s0,s0]]);q=[s0];let end=-1;for(let n=0;n<max&&end<0;n++){const z=[];for(const i of q){const x=i%W;for(const j of[x?i-1:-1,x<W-1?i+1:-1,i-W,i+W]){if(j<0||j>=W*H||from.has(j)||BUILT[j])continue;const c=g[j];if(WALK.has(c)&&!near[j]&&c!==C.shallow&&reach[j]){from.set(j,i);end=j;break}if(!CARVE.has(c)&&!(near[j]&&n<14))continue;from.set(j,i);z.push(j)}if(end>=0)break}q=z}
  if(end<0)return false;const path=[];for(let i=end;;i=from.get(i)){path.push([i%W,i/W|0]);if(from.get(i)===i)break}
  const f=floorAt(e.x,e.y,areaOf(e.x,e.y)),pts=path.filter((_,k)=>k%14===0||k===path.length-1).map(([a,b],k,l)=>k===0||k===l.length-1?[a,b]:[a+wob(a,b,16,7,411),b+wob(a,b,16,7,412)]);
  stroke(pts.length>1?pts:[path[0],[e.x,e.y]],(a,b)=>2.5+noise(a,b,18,413)*2,c=>CARVE.has(c)?f:null);return true};
const fill=e=>{const stop=e.p.findIndex(j=>TARGET.some(([a,b,q])=>Math.hypot(a-j%W,b-(j/W|0))<q)||LAIRS.some(l=>Math.hypot(l[0]-j%W,l[1]-(j/W|0))<24));if(stop===0)return;if(stop>0){e.junction=e.p[stop];e.p=e.p.slice(0,stop)}
  const c=SOLID[areaOf(e.x,e.y)],jx=e.junction%W,jy=e.junction/W|0,keep=e.dt[e.junction]+2;for(const i of e.p){const x=i%W,y=i/W|0;if(Math.hypot(x-jx,y-jy)<keep+2)continue;const r=Math.min(26,e.dt[i]+2);for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){if(a*a+b*b>r*r||Math.hypot(x+a-jx,y+b-jy)<keep)continue;const k=get(x+a,y+b);if(k>=0&&!LQ.has(k)&&!BUILT[(y+b)*W+x+a]&&WALK.has(k)&&k!==C.pier)set(x+a,y+b,OVER.get((y+b)*W+x+a)??c)}}};
const used={};const lair=(e,ar=areaOf(e.x,e.y),who)=>{const k=NEW[ar].length?NEW[ar].shift():OLD[ar][(used[ar]=(used[ar]??-1)+1)%OLD[ar].length];const name=who||k,{x,y}=e,rx=17+hash(x,y,51)*7,ry=13+hash(x,y,52)*6;
  patch(x,y,rx,ry,c=>LQ.has(c)||c===C.ground||c===C.volcano?null:{forest:C.dark,rock:C.stone,snow:C.snowGr,fire:C.hot}[ar]);strew(x,y,rx-3,ry-3,5,1.7,{forest:C.wall,rock:C.rock,snow:C.rock,fire:C.rock}[ar]);patch(x,y,5,4,dry({forest:C.ground,rock:C.ground,snow:C.ice,fire:C.superHot}[ar]),.5);LAIRS.push([x,y,name,ar])};
// trails that are too narrow become wide enough for a ball with some room
for(let k=0;k<6;k++){const any=flood(),w=wideFlood(),d=new Uint8Array(w);for(let i=W;i<W*H-W;i++)if(w[i])for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)d[i+b*W+a]=1;
  const add=[];for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){const i=y*W+x;if(!any[i]||d[i]||g[i]===C.shallow)continue;let nar=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(CARVE.has(g[i+b*W+a]))nar++;if(!nar)continue;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(CARVE.has(g[i+b*W+a])&&!BUILT[i+b*W+a])add.push([i+b*W+a,g[i]===C.pier?C.dark:g[i]])}
  console.log('widened',add.length);for(const[i,c]of add)g[i]=c;if(add.length<50)break}
// the roads of the plain lead somewhere
{const wid=x=>()=>x;for(let y=725;y<815;y++)for(let x=0;x<92;x++)if(get(x,y)===C.ground)set(x,y,C.grass);
 for(const p of[[[285,1128],[316,1149],[350,1136],[388,1152]],[[31,330],[53,395],[37,462],[68,515],[74,545]],[[80,575],[58,640],[97,716],[108,789]],[[108,789],[84,862],[122,930],[103,994]],[[215,748],[236,775],[250,795]],[[300,885],[262,893],[222,908]]])stroke(p,2.8,c=>LQ.has(c)?null:C.ground)}
const skip=new Set(),OVER=new Map();// crossings, and what is below them
// parts that lava or rock shuts off are joined to the rest, over cooled lava where it has to
const link=()=>{for(let k=0;k<50;k++){const w=roomy(),m=wideFlood(),seen=new Uint8Array(m);let best=null;for(let i=0;i<W*H;i++){if(!w[i]||seen[i])continue;const c=[i];seen[i]=1;for(let h=0;h<c.length;h++)for(const j of[c[h]-1,c[h]+1,c[h]-W,c[h]+W])if(w[j]&&!seen[j]){seen[j]=1;c.push(j)}if((c.length>250||c.some(j=>POI.some(a=>a[1].some(p=>Math.abs(p[0]-j%W)<14&&Math.abs(p[1]-(j/W|0))<11))||LAIRS.some(p=>Math.abs(p[0]-j%W)<12&&Math.abs(p[1]-(j/W|0))<10)))&&!(c[0]%W>1330&&(c[0]/W|0)>1090)&&c.length>20&&!skip.has(c[0]))if(!best||c.length>best.length)best=c}
  if(!best)break;const wet=Math.hypot(best[0]%W-1075,(best[0]/W|0)-1195)<40;const from=new Map(best.map(i=>[i,i]));let q=best,end=-1;for(let n=0;n<110&&end<0;n++){const z=[];for(const i of q){for(const j of[i-1,i+1,i-W,i+W]){if(j<0||j>=W*H||from.has(j))continue;if(m[j]){from.set(j,i);end=j;break}const c=g[j];if(!WALK.has(c)&&!CARVE.has(c)&&c!==C.lava&&!(wet&&c===C.water))continue;from.set(j,i);z.push(j)}if(end>=0)break}q=z}
  if(end<0){console.log('no link',best.length,best[0]%W,best[0]/W|0);skip.add(best[0]);continue}const path=[];for(let i=end;;i=from.get(i)){path.push([i%W,i/W|0]);if(from.get(i)===i)break}const[a,b]=path[path.length-1],fl=floorAt(a,b,areaOf(a,b));for(let e=0;e<3&&path.length;e++)path.push([2*a-path[Math.max(0,path.length-4)][0],2*b-path[Math.max(0,path.length-4)][1]]);
  for(const[x,y]of path)disk(x+wob(x,y,14,1.5,431),y+wob(x,y,14,1.5,432),2.7,(c,u,v)=>wet&&c===C.water?C.pier:c===C.lava?(OVER.set(v*W+u,c),C.stone):CARVE.has(c)?fl:null);console.log('linked',best.length,'at',a,b)}};link();
let reach;const tally={joined:0,removed:0};
let before=-1;for(let pass=0;pass<8;pass++){reach=wideFlood();const list=ends().sort((a,b)=>b.len-a.len);console.log('pass',pass,'trails that end:',list.length);if(!list.length||list.length===before)break;before=list.length;
  for(const e of list){if(block(get(e.x,e.y)))continue;if(LAIRS.some(l=>Math.hypot(l[0]-e.x,l[1]-e.y)<26))continue;
    const ar=areaOf(e.x,e.y),far=LAIRS.every(l=>Math.hypot(l[0]-e.x,l[1]-e.y)>(pass?68:95))&&TARGET.every(t=>Math.hypot(t[0]-e.x,t[1]-e.y)>62);
    let space=e.x>34&&e.x<W-34&&e.y>28&&e.y<H-28&&!(e.x<430&&e.y>560);if(space)for(let b=-15;b<=15;b+=3)for(let a=-18;a<=18;a+=3)if(LQ.has(get(e.x+a,e.y+b)))space=false;
    if(e.len>30&&far&&space&&NEW[ar].length&&pass<3){lair(e,ar);continue}
    if(join(e,pass<2?48:70)){tally.joined++;continue}
    if(e.len<34||!far||!space){fill(e);tally.removed++;continue}
    lair(e,ar)}}
for(const e of ends())console.log('STILL ENDS',e.x,e.y,e.len);console.log(tally,'lairs',LAIRS.length,LAIRS.map(l=>l[2]+'@'+l[0]+','+l[1]).join(' '),'left',JSON.stringify(NEW));
// pockets that nobody can reach become solid again
skip.clear();console.log('again');link();
{const F0=wideFlood();let z=0;for(let y=0;y<40;y++)for(let x=380;x<470;x++)if(F0[y*W+x])z++;console.log('altar reach before cleanup',z)}
{const m=wideFlood(),d=new Uint8Array(m);for(let k=0;k<3;k++){const c=new Uint8Array(d);for(let i=W;i<W*H-W;i++)if(c[i]&&!block(g[i]))for(const j of[i-1,i+1,i-W,i+W])if(!block(g[j]))d[j]=1}
 let n=0;const seen=new Uint8Array(W*H);for(let i=0;i<W*H;i++){if(seen[i]||d[i]||block(g[i]))continue;const comp=[i];seen[i]=1;for(let h=0;h<comp.length;h++){const x=comp[h]%W;for(const j of[x?comp[h]-1:-1,x<W-1?comp[h]+1:-1,comp[h]-W,comp[h]+W])if(j>=0&&j<W*H&&!seen[j]&&!d[j]&&!block(g[j])){seen[j]=1;comp.push(j)}}
   if((i%W>1330&&(i/W|0)>900)||(i%W>1355&&i%W<1560&&(i/W|0)>500&&(i/W|0)<710)||comp.some(j=>BUILT[j]||g[j]===C.sand||g[j]===C.shallow||g[j]===C.pier))continue;const x=i%W,y=i/W|0,c=SOLID[areaOf(x,y)];for(const j of comp)g[j]=c;n+=comp.length}
 console.log('unreachable floor made solid',n);
 const f=wideFlood();for(const[x,y,name]of[...POI.flatMap(a=>a[1].map(p=>[p[0],p[1],p[3]])),...LAIRS]){let o=0;for(let b=-16;b<=16;b++)for(let a=-16;a<=16;a++)if(f[(y+b)*W+x+a])o++;if(o<25)console.log('NOT REACHED',name,o)}}

}
// the wall of a city that comes later, with a closed gate: the end of the road through the pass
{const box=(x,y,w,h,c)=>{for(let b=0;b<h;b++)for(let a=0;a<w;a++)set(x+a,y+b,c)},Y=24;let l=1e9,r=0;
 for(let x=930;x<1030;x++)if(get(x,Y+3)===C.ground){l=Math.min(l,x);r=Math.max(r,x)}
 // the side trail joins the pass in front of the gate instead of behind it
 for(let y=0;y<30;y++)for(let x=918;x<968;x++)if(get(x,y)===C.snowGr||get(x,y)===C.snow)set(x,y,C.snowMt);
 stroke([[908,33],[916,42],[928,47],[940,49]],2.6,c=>(c===C.snowMt||c===C.rock)?C.snowGr:null);
 const m=(l+r)>>1,x0=m-62,x1=m+58;
 for(let y=0;y<Y+4;y++)for(let x=x0;x<=x1;x++)if(y<Y)set(x,y,C.stone);
 box(m-3,0,7,Y,C.ground);
 for(const[x,y,w,h]of[[-52,3,13,9],[-33,2,11,12],[-17,5,9,8],[9,3,12,10],[27,5,10,8],[42,2,11,11]])box(m+x,y,w,h,C.house);
 box(x0,Y-4,x1-x0+1,6,C.rock);// the wall
 for(const x of[-62,-36,28,50])box(m+x,Y-7,9,12,C.rock);// towers
 for(const x of[-15,6]){box(m+x,Y-8,10,14,C.rock);box(m+x+3,Y-4,4,5,C.stone)}// the gatehouse
 box(m-5,Y-4,11,6,C.wall);box(m,Y-4,1,6,C.rock);// two closed doors
 const open=flood();for(let x=0;x<W;x++)for(let y=0;y<Y-8;y++)if(x>=x0&&x<=x1&&open[y*W+x])throw new Error('a way past the gate at '+x+','+y);console.log('gate at',m,Y,'closed')}
// The road for new players: from the way out of the starting zone around its forest to the south gate of the town. Last, so it changes nothing else.
// It stays west of x = 1446: townMarkers.cjs closes the forest there.
road([[1571,984],[1546,992],[1520,988],[1496,1001],[1466,990],[1441,966],[1435,936],[1437,904],[1431,870],[1434,836],[1439,806],[1434,774],[1441,741]]);
const p=new PNG({width:W,height:H});for(let i=0;i<W*H;i++){p.data[i*4]=g[i]>>16;p.data[i*4+1]=(g[i]>>8)&255;p.data[i*4+2]=g[i]&255;p.data[i*4+3]=255}
const {addCoast}=require('./coastTerrain.cjs');
const {addEldergrove}=require('./eldergroveTerrain.cjs');
const {addMarsh}=require('./marshTerrain.cjs');
const {addPlain}=require('./plainTerrain.cjs');
const {addTownLand}=require('./townLandTerrain.cjs');
const {addFire}=require('./fireTerrain.cjs');
const {addFrost}=require('./frostTerrain.cjs');
const {addStone}=require('./stoneTerrain.cjs');
const {addRocky}=require('./rockyTerrain.cjs');
const {mendRoads}=require('./mendRoads.cjs');
const {addPlaces}=require('./placesTerrain.cjs');
const toPng=m=>{for(let i=0;i<W*H;i++){p.data[i*4]=m[i]>>16;p.data[i*4+1]=(m[i]>>8)&255;p.data[i*4+2]=m[i]&255}return PNG.sync.write(p)};

// fireTerrain.cjs moves the nest of the Dragon to the Fire Lands
{const of=n=>POI.find(([area])=>area===n)[1],from=of('FROSTPEAK'),k=from.findIndex(p=>p[3]==='The Dragon\'s Nest');const[nest]=from.splice(k,1);nest[0]=360;nest[1]=486;of('FIRE LANDS').push(nest)}
const L=[[615,62,'LAVA LANDS',32],[215,130,'FIRE LANDS',32],[640,410,'FIRE LANDS',28],[1100,40,'FROSTPEAK',34],[1090,390,'STONECROWN',34],[165,690,'THE GREAT PLAIN',34],[665,955,'ELDERGROVE',44],[1035,1155,'DELTA MARSH',26],[1449,595,'DRIFTMOOR',32],[1775,620,'DRIFTMOOR COAST',28],[1530,1045,'ROCKY SHORE',32],[1540,1108,'sailing pass',22],[1428,435,'Quarry',23],[1590,475,'Ice sawer',23],[1560,250,'Frostpeak spur',24],[1290,560,'Fishing',23],[1640,745,'Woodcutter',23],[842,858,'Ancient tree',22],[900,250,'Mountain pass',24],[1120,112,'Glacier',22],[1570,880,'Starting zone',22],[1850,985,'Fishing village',22],[1290,140,'River source',22]];

const COL={L:'#ffd54f',D:'#ff5a4d',P:'#6ec6ff',S:'#d58bff'};
const esc=t=>t.replace(/&/g,'&amp;');
const pin=(x,y,k,n,old)=>'<circle cx="'+x+'" cy="'+y+'" r="15" fill="'+COL[k]+'" stroke="'+(old?'#fff':'#101010')+'" stroke-width="'+(old?4:3)+'"/><text x="'+x+'" y="'+(y+6)+'" font-size="17" fill="#101010" stroke="none">'+n+'</text>';
const lairPin=(x,y,n)=>'<circle cx="'+x+'" cy="'+y+'" r="12" fill="#ff9a8f" stroke="#101010" stroke-width="2.5"/><text x="'+x+'" y="'+(y+5)+'" font-size="13" fill="#101010" stroke="none">'+n+'</text>';
const HIDE=new Set(['Ancient tree','Glacier','Fishing village','River source']);
const cols=[[0],[1,2],[3,4,5],[6,7,8]],CW=W/4;let legend='',bottom=0;
cols.forEach((ids,c)=>{let y=H+88;for(const id of ids){const[area,list]=POI[id];legend+='<text x="'+(c*CW+22)+'" y="'+y+'" font-size="20" fill="#fff" font-weight="700">'+esc(area)+'</text>';y+=32;
 for(const p of list){legend+='<g text-anchor="middle" font-weight="700">'+pin(c*CW+38,y-1,p[2],p.n,p[5])+'</g><text x="'+(c*CW+62)+'" y="'+(y-3)+'" font-size="16" fill="#fff" font-weight="700">'+esc(p[3])+'</text><text x="'+(c*CW+62)+'" y="'+(y+14)+'" font-size="13" fill="#c8ccd2">'+esc(p[4])+'</text>';y+=39}y+=22}bottom=Math.max(bottom,y)});
L.push([978,62,'City gate (closed)',20]);
// nothing strong lives near the town and the starting zone
const SWAP={'1717,944':'Goblin','1480,1038':'Crow','1479,777':'Goblin','1359,799':'Wolf','753,446':'Tempest Lord','1198,566':'Djinn','775,1091':'Wyvern'};
for(const k in SWAP){const l=LAIRS.find(l=>l[0]+','+l[1]===k);if(!l)throw new Error('no lair at '+k);l[2]=SWAP[k]}
LAIRS.push([1888,352,'Sea Serpent','sea']);LAIRS.sort((a,b)=>a[2]<b[2]?-1:1);{const y0=bottom+14;legend+='<text x="22" y="'+y0+'" font-size="20" fill="#fff" font-weight="700">LAIRS WHERE A TRAIL ENDS: one kind of creature each</text>';LAIRS.forEach((l,i)=>{const c=i%7,q=i/7|0;legend+='<g text-anchor="middle" font-weight="700">'+lairPin(38+c*272,y0+30+q*32,62+i)+'</g><text x="'+(60+c*272)+'" y="'+(y0+36+q*32)+'" font-size="16" fill="#fff" font-weight="700">'+l[2]+'</text>'});bottom=y0+30+Math.ceil(LAIRS.length/7)*32}
const key=[['L','landmark'],['D','lair of strong creatures'],['P','people, a safe place'],['S','secret'],['L','white edge: already in the game',1]].map(([k,t,o],i)=>'<g text-anchor="middle" font-weight="700">'+pin(38+i*250,H+32,k,'',o)+'</g><text x="'+(62+i*250)+'" y="'+(H+38)+'" font-size="17" fill="#fff">'+t+'</text>').join('');
const T=bottom+6;

require('./townMarkers.cjs')({g,W,H,C,OW,old,src,LAIRS,POI,wasInTown:(x,y)=>!!M[y*OW+x]});
addCoast({g,W,H,C});// after the creatures have their places, so none of them moves
addEldergrove({g,W,H,C,lairs:LAIRS});
addMarsh({g,W,H,C});
addPlain({g,W,H,C});
addFire({g,W,H,C});
addFrost({g,W,H,C});
addStone({g,W,H,C});
addRocky({g,W,H,C});
const sketch=addTownLand({g,W,H,C});
mendRoads({g,sketch,W,H});// after every script that leaves the roads of before where they were
addPlaces({g,sketch,W,H});// last: the points of interest, on the land as it is
const buf=toPng(sketch);// the sketch has the new land, without the markers
fs.writeFileSync(__dirname+'/../../../docs/sketches/map-update.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+T+'" width="'+W+'" height="'+T+'"><rect width="'+W+'" height="'+T+'" fill="#20242b"/><image width="'+W+'" height="'+H+'" href="data:image/png;base64,'+buf.toString('base64')+'"/><g font-family="Segoe UI, Arial, sans-serif" font-weight="700" text-anchor="middle" fill="#fff" stroke="#101010" stroke-width="6" stroke-linejoin="round" paint-order="stroke">'+L.filter(l=>!HIDE.has(l[2])).map(l=>'<text x="'+l[0]+'" y="'+l[1]+'" font-size="'+l[3]+'">'+l[2]+'</text>').join('')+'</g><g font-family="Segoe UI, Arial, sans-serif"><g text-anchor="middle" font-weight="700">'+POI.flatMap(a=>a[1]).map(p=>pin(p[0],p[1],p[2],p.n,p[5])).join('')+LAIRS.map((l,i)=>lairPin(l[0],l[1],62+i)).join('')+'</g>'+key+legend+'</g></svg>');
fs.writeFileSync(__dirname+'/../../../docs/town.png',toPng(g));
