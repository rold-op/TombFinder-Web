// Self-contained SVG Data URI assets for Tombstone photographs and Studio Avatars
// Ensures 100% zero-broken-image reliability in all environments

function svgToDataUri(svgString: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgString.trim())}`;
}

export const DEFAULT_USER_AVATAR = svgToDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
    <rect width="240" height="240" rx="120" fill="#e8eef8"/>
    <circle cx="120" cy="92" r="38" fill="#64748b"/>
    <path d="M52 212 C56 158, 184 158, 188 212 Z" fill="#64748b"/>
  </svg>
`);

export const AVATAR_PRESETS: Record<string, string> = {
  default: DEFAULT_USER_AVATAR,
  portrait1: '/avatars/avatar-1.png',
  portrait2: '/avatars/avatar-2.png',
  portrait3: '/avatars/avatar-3.png',
  portrait4: '/avatars/avatar-4.png',
  portrait5: '/avatars/avatar-5.png',
  portrait6: '/avatars/avatar-6.png',
  portrait7: '/avatars/avatar-7.png',
  portrait8: '/avatars/avatar-8.png'
};

export const TOMBSTONE_PHOTOS: Record<string, string> = {
  cruz: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 760" width="600" height="760">
      <defs>
        <linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e293b"/>
          <stop offset="65%" stop-color="#334155"/>
          <stop offset="100%" stop-color="#14532d"/>
        </linearGradient>
        <linearGradient id="stone1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#94a3b8"/>
          <stop offset="50%" stop-color="#64748b"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
      </defs>
      <!-- Background environment -->
      <rect width="600" height="760" fill="url(#sky1)"/>
      <!-- Soft sunlit glow -->
      <circle cx="490" cy="95" r="140" fill="#38bdf8" fill-opacity="0.12"/>
      <!-- Distant cypress silhouettes -->
      <path d="M60 540 L85 270 L110 540 Z" fill="#0f172a" fill-opacity="0.45"/>
      <path d="M490 540 L520 240 L550 540 Z" fill="#0f172a" fill-opacity="0.45"/>
      <!-- Tombstone Pedestal -->
      <rect x="85" y="595" width="430" height="65" rx="6" fill="#475569" stroke="#334155" stroke-width="3"/>
      <rect x="115" y="555" width="370" height="45" rx="4" fill="#64748b" stroke="#475569" stroke-width="2"/>
      <!-- Main Granite Arch Tablet -->
      <path d="M135 560 L135 215 C135 120, 465 120, 465 215 L465 560 Z" fill="url(#stone1)" stroke="#cbd5e1" stroke-opacity="0.4" stroke-width="3"/>
      <!-- Recessed Engraving Border -->
      <path d="M160 535 L160 225 C160 150, 440 150, 440 225 L440 535 Z" fill="none" stroke="#334155" stroke-width="3"/>
      <!-- Cross Emblem -->
      <path d="M294 168 L306 168 L306 218 L294 218 Z M280 182 L320 182 L320 194 L280 194 Z" fill="#1e293b"/>
      <!-- Engraved Inscription (Detected by PaddleOCR) -->
      <text x="300" y="255" text-anchor="middle" font-family="serif" font-size="22" font-weight="bold" fill="#0f172a" letter-spacing="4">R. I. P.</text>
      <text x="300" y="302" text-anchor="middle" font-family="sans-serif" font-size="28" font-weight="bold" fill="#0f172a" letter-spacing="2">JUAN DELA CRUZ</text>
      <line x1="210" y1="322" x2="390" y2="322" stroke="#334155" stroke-width="2"/>
      <text x="300" y="362" text-anchor="middle" font-family="monospace" font-size="19" font-weight="bold" fill="#1e293b">BORN: JAN 12, 1950</text>
      <text x="300" y="396" text-anchor="middle" font-family="monospace" font-size="19" font-weight="bold" fill="#1e293b">DIED: MAR 03, 2020</text>
      <text x="300" y="446" text-anchor="middle" font-family="serif" font-style="italic" font-size="15" fill="#1e293b">"ALWAYS REMEMBERED BY HIS FAMILY"</text>
      <rect x="230" y="476" width="140" height="32" rx="4" fill="#334155"/>
      <text x="300" y="497" text-anchor="middle" font-family="monospace" font-size="15" font-weight="bold" fill="#e2e8f0">PLOT B-12-03</text>
      <!-- Foreground Lawn -->
      <rect x="0" y="650" width="600" height="110" fill="#14532d"/>
      <path d="M0 650 Q300 635 600 650 L600 760 L0 760 Z" fill="#166534"/>
    </svg>
  `),
  santos: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 760" width="600" height="760">
      <defs>
        <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="70%" stop-color="#1e3a5f"/>
          <stop offset="100%" stop-color="#064e3b"/>
        </linearGradient>
        <linearGradient id="marble" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f1f5f9"/>
          <stop offset="60%" stop-color="#e2e8f0"/>
          <stop offset="100%" stop-color="#cbd5e1"/>
        </linearGradient>
      </defs>
      <rect width="600" height="760" fill="url(#sky2)"/>
      <rect x="95" y="590" width="410" height="65" rx="6" fill="#94a3b8"/>
      <path d="M140 590 L140 190 L300 130 L460 190 L460 590 Z" fill="url(#marble)" stroke="#94a3b8" stroke-width="3"/>
      <path d="M162 566 L162 206 L300 155 L438 206 L438 566 Z" fill="none" stroke="#64748b" stroke-width="2"/>
      <text x="300" y="235" text-anchor="middle" font-family="serif" font-size="18" font-weight="bold" fill="#334155" letter-spacing="3">IN LOVING MEMORY</text>
      <text x="300" y="292" text-anchor="middle" font-family="sans-serif" font-size="30" font-weight="bold" fill="#0f172a" letter-spacing="2">MARIA SANTOS</text>
      <line x1="205" y1="315" x2="395" y2="315" stroke="#94a3b8" stroke-width="2"/>
      <text x="300" y="356" text-anchor="middle" font-family="monospace" font-size="18" font-weight="bold" fill="#1e293b">BORN: APR 21, 1965</text>
      <text x="300" y="390" text-anchor="middle" font-family="monospace" font-size="18" font-weight="bold" fill="#1e293b">DIED: NOV 10, 2021</text>
      <text x="300" y="440" text-anchor="middle" font-family="serif" font-style="italic" font-size="16" fill="#334155">"BELOVED MOTHER AND SISTER"</text>
      <rect x="230" y="476" width="140" height="32" rx="4" fill="#1e293b"/>
      <text x="300" y="497" text-anchor="middle" font-family="monospace" font-size="15" font-weight="bold" fill="#f8fafc">PLOT C-05-17</text>
      <rect x="0" y="650" width="600" height="110" fill="#065f46"/>
    </svg>
  `),
  reyes: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 760" width="600" height="760">
      <defs>
        <linearGradient id="sky3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1c1917"/>
          <stop offset="70%" stop-color="#292524"/>
          <stop offset="100%" stop-color="#14532d"/>
        </linearGradient>
        <linearGradient id="limestone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#a8a29e"/>
          <stop offset="55%" stop-color="#78716c"/>
          <stop offset="100%" stop-color="#57534e"/>
        </linearGradient>
      </defs>
      <rect width="600" height="760" fill="url(#sky3)"/>
      <rect x="100" y="595" width="400" height="60" rx="5" fill="#44403c"/>
      <rect x="145" y="175" width="310" height="420" rx="24" fill="url(#limestone)" stroke="#44403c" stroke-width="4"/>
      <!-- Weathering moss accents -->
      <circle cx="165" cy="200" r="24" fill="#3f6212" fill-opacity="0.45"/>
      <circle cx="435" cy="560" r="32" fill="#3f6212" fill-opacity="0.45"/>
      <text x="300" y="255" text-anchor="middle" font-family="serif" font-size="18" font-weight="bold" fill="#292524" letter-spacing="2">HERE LIES</text>
      <text x="300" y="305" text-anchor="middle" font-family="sans-serif" font-size="29" font-weight="bold" fill="#1c1917" letter-spacing="2">PEDRO REYES</text>
      <text x="300" y="358" text-anchor="middle" font-family="monospace" font-size="18" font-weight="bold" fill="#292524">B. AUG 15, 1940</text>
      <text x="300" y="392" text-anchor="middle" font-family="monospace" font-size="18" font-weight="bold" fill="#292524">D. JUN 22, 2018</text>
      <text x="300" y="442" text-anchor="middle" font-family="serif" font-style="italic" font-size="15" fill="#292524">"FOREVER IN OUR HEARTS"</text>
      <rect x="230" y="480" width="140" height="32" rx="4" fill="#292524"/>
      <text x="300" y="501" text-anchor="middle" font-family="monospace" font-size="15" font-weight="bold" fill="#d6d3d1">PLOT A-03-12</text>
      <rect x="0" y="650" width="600" height="110" fill="#14532d"/>
    </svg>
  `),
  luna: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 760" width="600" height="760">
      <defs>
        <linearGradient id="sky4" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="70%" stop-color="#1e293b"/>
          <stop offset="100%" stop-color="#064e3b"/>
        </linearGradient>
        <linearGradient id="blackgranite" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#334155"/>
          <stop offset="50%" stop-color="#1e293b"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </linearGradient>
      </defs>
      <rect width="600" height="760" fill="url(#sky4)"/>
      <rect x="95" y="590" width="410" height="65" rx="6" fill="#1e293b"/>
      <rect x="135" y="165" width="330" height="425" rx="14" fill="url(#blackgranite)" stroke="#475569" stroke-width="3"/>
      <text x="300" y="245" text-anchor="middle" font-family="serif" font-size="18" font-weight="bold" fill="#fbbf24" letter-spacing="3">REMEMBERING</text>
      <text x="300" y="298" text-anchor="middle" font-family="sans-serif" font-size="28" font-weight="bold" fill="#f8fafc" letter-spacing="2">ANTONIO LUNA</text>
      <line x1="205" y1="320" x2="395" y2="320" stroke="#fbbf24" stroke-opacity="0.5" stroke-width="2"/>
      <text x="300" y="362" text-anchor="middle" font-family="monospace" font-size="18" font-weight="bold" fill="#e2e8f0">BORN: OCT 29, 1975</text>
      <text x="300" y="396" text-anchor="middle" font-family="monospace" font-size="18" font-weight="bold" fill="#e2e8f0">DIED: JAN 14, 2024</text>
      <text x="300" y="446" text-anchor="middle" font-family="serif" font-style="italic" font-size="15" fill="#cbd5e1">"FAITHFUL SERVANT &amp; DEVOTED FATHER"</text>
      <rect x="230" y="482" width="140" height="32" rx="4" fill="#fbbf24"/>
      <text x="300" y="503" text-anchor="middle" font-family="monospace" font-size="15" font-weight="bold" fill="#0f172a">PLOT B-12-04</text>
      <rect x="0" y="650" width="600" height="110" fill="#064e3b"/>
    </svg>
  `)
};
