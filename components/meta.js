export const GAMES = [
  ['crash', 'Crash', '#7a1fa2,#ff4d6d'],
  ['color', 'WIN GO', '#e53935,#8e44ad'],
  ['dice', 'Dice', '#0f6bff,#12c2e9'],
  ['mines', 'Mines', '#0b8f5a,#9be15d'],
  ['limbo', 'Limbo', '#ff7a18,#ffd200'],
  ['keno', 'Keno', '#6a3df0,#c471ed'],
  ['flip', 'Coin Flip', '#444c5c,#9aa5b8'],
  ['fortune_gems', 'Fortune Gems 3', '#b86b00,#ffd04d'],
  ['super_ace', 'Super Ace Deluxe', '#6b1d0c,#f5b027'],
  ['fruit_mania', 'Fruit Slot 2', '#d44500,#ffbe0b'],
  ['strike_777', 'Vegas Vegas', '#064f22,#22c55e'],
  ['money_coming', 'Money Coming', '#8c0f2e,#f5b027'],
]

export const ICON = {
  crash: <><path d="M10 85 Q40 80 60 55 T95 12" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" /><circle cx="95" cy="12" r="6" fill="#fff" /></>,
  color: <><circle cx="32" cy="38" r="18" fill="#2e9e5b" stroke="#fff" strokeWidth="3" /><circle cx="68" cy="38" r="18" fill="#e53935" stroke="#fff" strokeWidth="3" /><circle cx="50" cy="62" r="18" fill="#8e44ad" stroke="#fff" strokeWidth="3" /></>,
  dice: <><rect x="22" y="18" width="56" height="56" rx="12" fill="#fff" /><g fill="#0f6bff"><circle cx="38" cy="34" r="5" /><circle cx="62" cy="34" r="5" /><circle cx="50" cy="46" r="5" /><circle cx="38" cy="58" r="5" /><circle cx="62" cy="58" r="5" /></g></>,
  mines: <><path d="M50 14 L78 36 L66 70 L34 70 L22 36Z" fill="#fff" opacity=".92" /><path d="M50 14 L50 70 M22 36 L78 36" stroke="#0b8f5a" strokeWidth="3" /></>,
  limbo: <><path d="M18 70 L50 20 L82 70 L50 58Z" fill="#fff" /><circle cx="50" cy="42" r="6" fill="#ff7a18" /></>,
  keno: <g fill="#fff"><circle cx="30" cy="28" r="7" /><circle cx="50" cy="28" r="7" opacity=".5" /><circle cx="70" cy="28" r="7" /><circle cx="30" cy="48" r="7" opacity=".5" /><circle cx="50" cy="48" r="7" /><circle cx="70" cy="48" r="7" opacity=".5" /><circle cx="30" cy="68" r="7" /><circle cx="50" cy="68" r="7" opacity=".5" /><circle cx="70" cy="68" r="7" /></g>,
  flip: <><circle cx="50" cy="42" r="27" fill="#f2c230" stroke="#fff3b0" strokeWidth="5" /><text x="50" y="52" textAnchor="middle" fontSize="28" fontWeight="800" fill="#6b4a00">H</text></>,
  fortune_gems: <><polygon points="50,14 82,36 70,76 30,76 18,36" fill="#ff2e55" stroke="#ffd04d" strokeWidth="4" /><polygon points="50,28 65,40 60,62 40,62 35,40" fill="#ff8fa3" opacity=".7" /></>,
  super_ace: <><rect x="22" y="14" width="56" height="72" rx="8" fill="#fff" stroke="#f5b027" strokeWidth="4" /><text x="50" y="60" textAnchor="middle" fontSize="34" fontWeight="900" fill="#111">♠</text></>,
  fruit_mania: <><rect x="16" y="16" width="68" height="68" rx="14" fill="#ff8c00" stroke="#fff3b0" strokeWidth="4" /><text x="50" y="58" textAnchor="middle" fontSize="22" fontWeight="900" fill="#fff">77</text></>,
  strike_777: <><rect x="16" y="22" width="68" height="56" rx="10" fill="#064f22" stroke="#ffd000" strokeWidth="4" /><text x="50" y="58" textAnchor="middle" fontSize="26" fontWeight="900" fill="#ffe066">777</text></>,
  money_coming: <><circle cx="50" cy="50" r="34" fill="#9e1b32" stroke="#ffd04d" strokeWidth="4" /><text x="50" y="58" textAnchor="middle" fontSize="30" fontWeight="900" fill="#fff4b8">$</text></>,
}
