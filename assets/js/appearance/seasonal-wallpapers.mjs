// Shared seasonal catalog — keep the same IDs and translations in Univita.
// Decorative vector/CSS designs; no external photos or network requests.
export const SEASONAL_WALLPAPERS = [
  ['christmas-evergreen','Christmas evergreen','クリスマス・モミの森','Bosque navideño','Weihnachtswald'],
  ['christmas-ornaments','Christmas ornaments','クリスマス・オーナメント','Adornos navideños','Weihnachtsschmuck'],
  ['christmas-snow','Christmas snow','クリスマス・雪の夜','Nieve navideña','Weihnachtsschnee'],
  ['newyear-hatsuhinode','New Year sunrise','お正月・初日の出','Amanecer de Año Nuevo','Neujahrsmorgen'],
  ['newyear-ume','New Year plum blossoms','お正月・梅の花','Flores de ciruelo','Neujahrs-Pflaumenblüte'],
  ['newyear-fireworks','New Year fireworks','お正月・花火','Fuegos de Año Nuevo','Neujahrsfeuerwerk']
];
export const SEASONAL_GROUP = {
  id:'seasonal',
  labels:{en:'Seasonal',ja:'季節・行事',es:'Temporadas',de:'Jahreszeiten'},
  ids:SEASONAL_WALLPAPERS.map(row=>row[0])
};
