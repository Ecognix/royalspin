export const GAMES = [
  ['crash', 'Crash', '#7a1fa2,#ff4d6d'],
  ['color', 'WIN GO', '#e53935,#8e44ad'],
  ['dice', 'Dice', '#0f6bff,#12c2e9'],
  ['mines', 'Mines', '#0b8f5a,#9be15d'],
  ['limbo', 'Limbo', '#ff7a18,#ffd200'],
  ['keno', 'Keno', '#6a3df0,#c471ed'],
  ['flip', 'Coin Flip', '#444c5c,#9aa5b8'],
  ['fruit_fiesta', 'Fruit Fiesta', '#ff5964,#ffca3a'],
  ['mythic_reels', 'Mythic Reels', '#46237a,#e5a84b'],
  ['neon_777', 'Neon 777', '#101c53,#24e0de'],
]

export const ICON = {
  crash: <><path d="M10 85 Q40 80 60 55 T95 12" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" /><circle cx="95" cy="12" r="6" fill="#fff" /></>,
  color: <><circle cx="32" cy="38" r="18" fill="#2e9e5b" stroke="#fff" strokeWidth="3" /><circle cx="68" cy="38" r="18" fill="#e53935" stroke="#fff" strokeWidth="3" /><circle cx="50" cy="62" r="18" fill="#8e44ad" stroke="#fff" strokeWidth="3" /></>,
  dice: <><rect x="22" y="18" width="56" height="56" rx="12" fill="#fff" /><g fill="#0f6bff"><circle cx="38" cy="34" r="5" /><circle cx="62" cy="34" r="5" /><circle cx="50" cy="46" r="5" /><circle cx="38" cy="58" r="5" /><circle cx="62" cy="58" r="5" /></g></>,
  mines: <><path d="M50 14 L78 36 L66 70 L34 70 L22 36Z" fill="#fff" opacity=".92" /><path d="M50 14 L50 70 M22 36 L78 36" stroke="#0b8f5a" strokeWidth="3" /></>,
  limbo: <><path d="M18 70 L50 20 L82 70 L50 58Z" fill="#fff" /><circle cx="50" cy="42" r="6" fill="#ff7a18" /></>,
  keno: <g fill="#fff"><circle cx="30" cy="28" r="7" /><circle cx="50" cy="28" r="7" opacity=".5" /><circle cx="70" cy="28" r="7" /><circle cx="30" cy="48" r="7" opacity=".5" /><circle cx="50" cy="48" r="7" /><circle cx="70" cy="48" r="7" opacity=".5" /><circle cx="30" cy="68" r="7" /><circle cx="50" cy="68" r="7" opacity=".5" /><circle cx="70" cy="68" r="7" /></g>,
  flip: <><circle cx="50" cy="42" r="27" fill="#f2c230" stroke="#fff3b0" strokeWidth="5" /><text x="50" y="52" textAnchor="middle" fontSize="28" fontWeight="800" fill="#6b4a00">H</text></>,
  fruit_fiesta: <><circle cx="38" cy="43" r="20" fill="#ff5964" stroke="#fff" strokeWidth="3" /><path d="M37 24q4-10 14-9-2 10-14 9" fill="#70c65b" /><circle cx="65" cy="54" r="15" fill="#ffca3a" stroke="#fff" strokeWidth="3" /><path d="M63 40q1-8 9-9" fill="none" stroke="#70c65b" strokeWidth="4" /></>,
  mythic_reels: <><path d="M28 66 20 34l21-18 25 12 7 28-24 13Z" fill="#773ad2" stroke="#fff" strokeWidth="3" /><path d="m31 43 12-10 11 8-7 12Z" fill="#f2b748" /><circle cx="39" cy="40" r="3" fill="#fff" /><circle cx="54" cy="42" r="3" fill="#fff" /></>,
  neon_777: <><rect x="17" y="22" width="66" height="48" rx="8" fill="#142450" stroke="#fff" strokeWidth="3" /><text x="50" y="57" textAnchor="middle" fontSize="27" fontWeight="900" fill="#3cf2e6">777</text><path d="M34 22v-8h32v8" fill="none" stroke="#fff" strokeWidth="4" /></>,
}
