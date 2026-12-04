import {SEASONAL_GROUP,SEASONAL_WALLPAPERS} from './seasonal-wallpapers.mjs';
// Curated appearance-only sources. Unsplash photos load only when a user
// explicitly opens the Real Photos tab or selects a photo background.
// No photos, identities or app records are ever uploaded.
// Source/photographer pages are linked in the settings preview.
export const PHOTO_WALLPAPERS={
 "photo-ny": {
  "photo": "1648387452958-0ea987c725df",
  "page": "https://unsplash.com/photos/a-view-of-a-city-from-the-water-at-sunset-VD4D8ATPVnM"
 },
 "photo-ny-day": {
  "photo": "1644985163278-3cabba5b6ab7",
  "page": "https://unsplash.com/photos/a-large-body-of-water-with-a-city-in-the-background-DM5n5vhizdU"
 },
 "photo-hawaii": {
  "photo": "1507876466758-bc54f384809c",
  "page": "https://unsplash.com/photos/aerial-photography-of-building-near-sea-VxFQCqaI7pk"
 },
 "photo-tropical": {
  "photo": "1507525428034-b723cf961d3e",
  "page": "https://unsplash.com/s/photos/tropical-beach"
 },
 "photo-germany": {
  "photo": "1587330979470-3595ac045ab0",
  "page": "https://unsplash.com/photos/brandenburg-gate-at-night-in-berlin-uFGi0_YciE0"
 },
 "photo-alps": {
  "photo": "1748375748328-d9e30a0adc02",
  "page": "https://unsplash.com/photos/snowy-mountains-reflected-in-a-tranquil-lake-LQrUcLkPXtE"
 },
 "photo-forest": {
  "photo": "1698869628299-5d0e570142fb",
  "page": "https://unsplash.com/photos/an-aerial-view-of-a-forest-with-lots-of-trees-tSif_KvDwZI"
 },
 "photo-ocean": {
  "photo": "1730133247663-0cc70f09b266",
  "page": "https://unsplash.com/photos/an-aerial-view-of-the-ocean-with-waves-zsNrR10moAI"
 },
 "photo-cosmos": {
  "photo": "1592035659284-3b39971c1107",
  "page": "https://unsplash.com/s/photos/cosmos"
 },
 "photo-aurora": {
  "photo": "1488703480497-dfcccd4894d1",
  "page": "https://unsplash.com/s/photos/northern-lights-iceland"
 },
 "photo-stars": {
  "photo": "1519608487953-e999c86e7455",
  "page": "https://unsplash.com/s/photos/starry-night"
 },
 "photo-mountain": {
  "photo": "1464822759023-fed622ff2c3b",
  "page": "https://unsplash.com/s/photos/mountains"
 }
};
export const WALLPAPER_GROUPS=[
 {
  "id": "pattern",
  "labels": {
   "en": "Patterns",
   "ja": "模様",
   "es": "Patrones",
   "de": "Muster"
  },
  "ids": [
   "none",
   "aurora",
   "ocean",
   "sunset",
   "forest",
   "grid",
   "stardust",
   "sunrise",
   "midnight",
   "paper",
   "nebula",
   "sakura",
   "minted",
   "desert",
   "horizon",
   "lattice",
   "rainbow",
   "minimal"
  ]
 },
 {
  "id": "photo",
  "labels": {
   "en": "Real photos",
   "ja": "実写・風景",
   "es": "Fotos reales",
   "de": "Echte Fotos"
  },
  "ids": [
   "photo-ny",
   "photo-ny-day",
   "photo-hawaii",
   "photo-tropical",
   "photo-germany",
   "photo-alps",
   "photo-forest",
   "photo-ocean",
   "photo-cosmos",
   "photo-aurora",
   "photo-stars",
   "photo-mountain"
  ]
 },
 {
  "id": "material",
  "labels": {
   "en": "Materials",
   "ja": "素材・メタリック",
   "es": "Materiales",
   "de": "Materialien"
  },
  "ids": [
   "chrome",
   "gold",
   "silver",
   "titanium",
   "copper",
   "marble",
   "obsidian",
   "velvet",
   "carbon",
   "pearl",
   "crystal",
   "linen",
   "hologram-metal",
   "iridescent"
  ]
 },
 {
  "id": "creative",
  "labels": {
   "en": "Creative",
   "ja": "クリエイティブ",
   "es": "Creativos",
   "de": "Kreativ"
  },
  "ids": [
   "synthwave",
   "cyber-grid",
   "electric",
   "liquid-ink",
   "prism",
   "vaporwave",
   "cosmic-dust",
   "aurora-silk",
   "matrix",
   "zen",
   "candy",
   "lava",
   "blueprint",
   "kaleidoscope"
  ]
 }
];
export const EXTRA_WALLPAPER_OPTIONS=[
 [
  "photo-ny",
  "New York skyline",
  "ニューヨーク",
  "Nueva York",
  "New York"
 ],
 [
  "photo-ny-day",
  "Manhattan by day",
  "マンハッタン",
  "Manhattan",
  "Manhattan"
 ],
 [
  "photo-hawaii",
  "Hawaii Waikiki",
  "ハワイ・ワイキキ",
  "Hawái",
  "Hawaii Waikiki"
 ],
 [
  "photo-tropical",
  "Tropical beach",
  "南国のビーチ",
  "Playa tropical",
  "Tropischer Strand"
 ],
 [
  "photo-germany",
  "Berlin at night",
  "ドイツ・ベルリン",
  "Berlín",
  "Berlin"
 ],
 [
  "photo-alps",
  "Snowy Alps",
  "雪山・アルプス",
  "Los Alpes",
  "Schneealpen"
 ],
 [
  "photo-forest",
  "Forest canopy",
  "緑の森",
  "Bosque verde",
  "Grüner Wald"
 ],
 [
  "photo-ocean",
  "Ocean waves",
  "海の波",
  "Olas del mar",
  "Meereswellen"
 ],
 [
  "photo-cosmos",
  "Deep cosmos",
  "宇宙・銀河",
  "Cosmos",
  "Kosmos"
 ],
 [
  "photo-aurora",
  "Iceland aurora",
  "オーロラの夜",
  "Aurora boreal",
  "Nordlichter"
 ],
 [
  "photo-stars",
  "Starry night sky",
  "満天の星空",
  "Cielo estrellado",
  "Sternenhimmel"
 ],
 [
  "photo-mountain",
  "Mountain landscape",
  "雄大な山並み",
  "Montañas",
  "Berglandschaft"
 ],
 [
  "chrome",
  "Liquid chrome",
  "液体クローム",
  "Cromo líquido",
  "Chrom flüssig"
 ],
 [
  "gold",
  "Gold foil",
  "金箔",
  "Lámina dorada",
  "Blattgold"
 ],
 [
  "silver",
  "Brushed silver",
  "ブラッシュドシルバー",
  "Plata cepillada",
  "Gebürstetes Silber"
 ],
 [
  "titanium",
  "Titanium",
  "チタン",
  "Titanio",
  "Titan"
 ],
 [
  "copper",
  "Warm copper",
  "銅",
  "Cobre",
  "Kupfer"
 ],
 [
  "marble",
  "Marble",
  "大理石",
  "Mármol",
  "Marmor"
 ],
 [
  "obsidian",
  "Obsidian",
  "黒曜石",
  "Obsidiana",
  "Obsidian"
 ],
 [
  "velvet",
  "Velvet",
  "ベルベット",
  "Terciopelo",
  "Samt"
 ],
 [
  "carbon",
  "Carbon fiber",
  "カーボン",
  "Fibra de carbono",
  "Carbon"
 ],
 [
  "pearl",
  "Pearlescent",
  "真珠光沢",
  "Perlado",
  "Perlmutt"
 ],
 [
  "crystal",
  "Crystal facets",
  "クリスタル",
  "Cristal",
  "Kristall"
 ],
 [
  "linen",
  "Natural linen",
  "リネン",
  "Lino natural",
  "Leinen"
 ],
 [
  "hologram-metal",
  "Holographic metal",
  "ホログラム金属",
  "Metal holográfico",
  "Hologramm-Metall"
 ],
 [
  "iridescent",
  "Iridescent",
  "玉虫色",
  "Iridiscente",
  "Schillernd"
 ],
 [
  "synthwave",
  "Synthwave",
  "シンセウェーブ",
  "Synthwave",
  "Synthwave"
 ],
 [
  "cyber-grid",
  "Cyber grid",
  "サイバーグリッド",
  "Cuadrícula ciber",
  "Cyber-Raster"
 ],
 [
  "electric",
  "Electric energy",
  "電撃",
  "Energía eléctrica",
  "Elektrisch"
 ],
 [
  "liquid-ink",
  "Ink bloom",
  "インクの流れ",
  "Tinta líquida",
  "Fließende Tinte"
 ],
 [
  "prism",
  "Prism",
  "プリズム",
  "Prisma",
  "Prisma"
 ],
 [
  "vaporwave",
  "Vaporwave",
  "ヴェイパーウェーブ",
  "Vaporwave",
  "Vaporwave"
 ],
 [
  "cosmic-dust",
  "Cosmic dust",
  "宇宙の塵",
  "Polvo cósmico",
  "Kosmischer Staub"
 ],
 [
  "aurora-silk",
  "Aurora silk",
  "オーロラシルク",
  "Seda aurora",
  "Aurora-Seide"
 ],
 [
  "matrix",
  "Digital rain",
  "デジタルレイン",
  "Lluvia digital",
  "Datenregen"
 ],
 [
  "zen",
  "Zen ink",
  "禅の墨",
  "Tinta zen",
  "Zen-Tinte"
 ],
 [
  "candy",
  "Candy gradient",
  "キャンディ",
  "Caramelo",
  "Bonbonfarben"
 ],
 [
  "lava",
  "Lava glow",
  "溶岩の輝き",
  "Lava",
  "Lava-Glühen"
 ],
 [
  "blueprint",
  "Blueprint",
  "設計図",
  "Plano técnico",
  "Blaupause"
 ],
 [
  "kaleidoscope",
  "Kaleidoscope",
  "万華鏡",
  "Caleidoscopio",
  "Kaleidoskop"
 ]
].filter(row=>!row[0].startsWith('photo-') || !['photo-tropical','photo-cosmos','photo-aurora','photo-stars','photo-mountain'].includes(row[0]));
// Only photos with an individual source page are offered.
for (const id of Object.keys(PHOTO_WALLPAPERS)) {
 if (PHOTO_WALLPAPERS[id].page.includes('/s/photos/')) delete PHOTO_WALLPAPERS[id];
}
WALLPAPER_GROUPS.find(g=>g.id==='photo').ids = Object.keys(PHOTO_WALLPAPERS);
WALLPAPER_GROUPS.push(SEASONAL_GROUP);
EXTRA_WALLPAPER_OPTIONS.push(...SEASONAL_WALLPAPERS);
export function wallpaperGroup(id){return WALLPAPER_GROUPS.find(g=>g.ids.includes(id))?.id||'pattern'}
export function photoWallpaperURL(id,width=1400){
 const record=PHOTO_WALLPAPERS[id];if(!record)return null;
 const w=Math.max(128,Math.min(1920,Number(width)||1400));
 return 'https://images.unsplash.com/photo-'+record.photo+'?auto=format&fit=crop&w='+w+'&q=74';
}
export function photoWallpaperCredit(id){return PHOTO_WALLPAPERS[id]?.page||null}
export function wallpaperGroupLabel(id,lang='en'){const g=WALLPAPER_GROUPS.find(x=>x.id===id);return g?.labels?.[lang]||g?.labels?.en||id}

