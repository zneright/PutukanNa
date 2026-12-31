export type VersionId =
  | 'general'
  | 'pamilya'
  | 'barkada'
  | 'jowa'
  | 'single'
  | 'katrabaho'
  | 'ofw';

export type PaletteId =
  | 'fiesta'
  | 'gold'
  | 'neon'
  | 'kilig'
  | 'aurora'
  | 'rainbow';

export interface VersionDefinition {
  id: VersionId;
  label: string;
  shortLabel: string;
  emoji: string;
  badge: string;
  hook: string;
  description: string;
  defaultPalette: PaletteId;
  accentColor: string;
  cardBorder: string;
  cardGlow: string;
  defaultHirit: string;
  hiritPool: string[];
  defaultMessage: string;
  messageIdeas: string[];
}

export interface FireworkPalette {
  id: PaletteId;
  label: string;
  swatches: [string, string, string, string];
  burstColors: string[];
  textColors: string[];
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
}

export const VERSION_ORDER: VersionId[] = [
  'general',
  'pamilya',
  'barkada',
  'jowa',
  'single',
  'katrabaho',
  'ofw',
];

export const VERSIONS: Record<VersionId, VersionDefinition> = {
  general: {
    id: 'general',
    label: 'General',
    shortLabel: 'General',
    emoji: '🎆',
    badge: 'PARA SA LAHAT • 2027',
    hook: 'Swak kahit kanino ✨',
    description: 'Swak kahit kanino — kapitbahay, kaibigan, GC, o ninong at ninang',
    defaultPalette: 'fiesta',
    accentColor: '#facc15',
    cardBorder: '#f59e0b',
    cardGlow: 'linear-gradient(135deg, rgba(250, 204, 21, 0.22), rgba(249, 115, 22, 0.14))',
    defaultHirit:
      'Bagong taon, bagong pag-asa—sana busog ang tiyan, puno ang wallet, at magaan ang 2027 mo!',
    hiritPool: [
      'Bagong taon, bagong pag-asa—sana busog ang tiyan, puno ang wallet, at magaan ang 2027 mo!',
      'Happy 2027! Sana ang plot twist mo ngayong taon ay puro good news at walang biglaang bayarin.',
      'Maligayang Bagong Taon! Tumalon ka man o hindi, sana tumaas ang swerte mo ngayong 2027.',
      'Bagong taon na! Iwan na sa 2026 ang stress—baunin lang ang hamon, leche flan, at good vibes.',
      'Cheers sa 2027! Sana laging malakas ang Wi-Fi, malamig ang tubig, at masaya ang puso mo.',
    ],
    defaultMessage:
      'Manigong Bagong Taon! Salamat sa pagiging parte ng 2026 ko. Nawa\'y puno ng kalusugan, saya, at blessings ang 2027 mo!',
    messageIdeas: [
      'Manigong Bagong Taon! Salamat sa pagiging parte ng 2026 ko. Nawa\'y puno ng kalusugan, saya, at blessings ang 2027 mo!',
      'Happy New Year 2027! Wishing you peace of mind, good health, at maraming dahilan para ngumiti ngayong taon!',
      'Bagong taon, bagong simula! Sana matupad lahat ng tahimik mong pinagdarasal ngayong 2027.',
    ],
  },
  pamilya: {
    id: 'pamilya',
    label: 'Pamilya',
    shortLabel: 'Pamilya',
    emoji: '🏠',
    badge: 'PARA SA PAMILYA • 2027',
    hook: 'Tupperware ni Mama 😂',
    description: 'Para kay Mama, Papa, mga kapatid, at buong angkan',
    defaultPalette: 'gold',
    accentColor: '#fbbf24',
    cardBorder: '#f97316',
    cardGlow: 'linear-gradient(135deg, rgba(251, 191, 36, 0.24), rgba(220, 38, 38, 0.15))',
    defaultHirit:
      "Bagong taon na, pero 'yung tupperware ni Mama, hindi pa rin naibabalik.",
    hiritPool: [
      "Bagong taon na, pero 'yung tupperware ni Mama, hindi pa rin naibabalik.",
      'Happy 2027! Sana ngayong taon, wala nang magtanong kung kailan ka mag-aasawa sa reunion.',
      'Manigong Bagong Taon! Ubos na ang fruit salad, pero ang pagmamahal ng pamilya, unli pa rin.',
      "Bagong taon na—sana hindi na 'pwede pa 'yan' ang sagot sa lumang plastic container.",
      '2027 na! Sabay-sabay tumalon, sabay-sabay kumain, at sabay-sabay maghugas ng pinagkainan.',
    ],
    defaultMessage:
      'Happy New Year sa pinakamamahal kong pamilya! Salamat sa walang sawang suporta, tawa, at pagmamahal. Mas masagana at masayang 2027 para sa ating lahat!',
    messageIdeas: [
      'Happy New Year sa pinakamamahal kong pamilya! Salamat sa walang sawang suporta, tawa, at pagmamahal. Mas masagana at masayang 2027 para sa ating lahat!',
      'Manigong Bagong Taon! Kahit maingay at makulit tayo, kayo pa rin ang pinakamalaking blessing ko. Laging mag-ingat at maging malusog sa 2027!',
      'Cheers sa 2027! More Media Noche, more family bonding, at zero stress para sa bahay natin!',
    ],
  },
  barkada: {
    id: 'barkada',
    label: 'Barkada',
    shortLabel: 'Barkada',
    emoji: '🍻',
    badge: 'PARA SA BARKADA • 2027',
    hook: "'G ako' since 2024",
    description: 'Sa tropang puro drawing pero solid pa rin',
    defaultPalette: 'neon',
    accentColor: '#38bdf8',
    cardBorder: '#a855f7',
    cardGlow: 'linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(168, 85, 247, 0.18))',
    defaultHirit:
      "2027 na. 'Yung 'G ako' mo noong 2024, hinihintay pa rin namin.",
    hiritPool: [
      "2027 na. 'Yung 'G ako' mo noong 2024, hinihintay pa rin namin.",
      'Happy 2027! Sana matuloy na ang outing na nasa group chat pa lang mula 2023.',
      "Bagong taon, same tropa—'yung 'on the way na' pero kakaligo pa lang.",
      'Cheers sa 2027! Bawas-bawasan na ang drawing, dagdagan na ang ambagan.',
      'New Year na, pero ikaw pa rin ang unang nawawala kapag bayaran na ng bill!',
    ],
    defaultMessage:
      'Happy 2027, tropa! Salamat sa mga chika, tawa, at emergency moral support buong 2026. Sana ngayong taon, matuloy na talaga ang lakad natin!',
    messageIdeas: [
      'Happy 2027, tropa! Salamat sa mga chika, tawa, at emergency moral support buong 2026. Sana ngayong taon, matuloy na talaga ang lakad natin!',
      'Manigong Bagong Taon sa solid kong barkada! More wins, more gala, at bawal na mag-cancel last minute ngayong 2027!',
      'Cheers sa isa pang taon ng kalokohan at tagumpay! Proud ako sa inyong lahat—kita-kits soon!',
    ],
  },
  jowa: {
    id: 'jowa',
    label: 'Jowa / Crush',
    shortLabel: 'Jowa / Crush',
    emoji: '💘',
    badge: 'KILIG EDITION • 2027',
    hook: '12 bilog na prutas 💌',
    description: 'May konting tamis at pasimpleng banat',
    defaultPalette: 'kilig',
    accentColor: '#fb7185',
    cardBorder: '#ec4899',
    cardGlow: 'linear-gradient(135deg, rgba(251, 113, 133, 0.24), rgba(236, 72, 153, 0.18))',
    defaultHirit:
      'Labindalawang bilog na prutas, pero ikaw pa rin ang hinahanap ko.',
    hiritPool: [
      'Labindalawang bilog na prutas, pero ikaw pa rin ang hinahanap ko.',
      "Happy 2027! Kung paputok ka, ikaw 'yung hindi nakakatakot—nakakakilig lang.",
      'Bagong taon na, pero ikaw pa rin ang paborito kong plot twist.',
      'Sana sa 2027, hindi lang fireworks ang nag-sspark—tayo rin.',
      'Kahit gaano kalakas ang putukan, tibok pa rin ng puso ko sa\'yo ang pinakamalakas.',
    ],
    defaultMessage:
      'Happy New Year 2027! Salamat sa pagpapasaya ng 2026 ko. Excited na akong salubungin ang mas maraming magagandang alaala kasama ka!',
    messageIdeas: [
      'Happy New Year 2027! Salamat sa pagpapasaya ng 2026 ko. Excited na akong salubungin ang mas maraming magagandang alaala kasama ka!',
      'Manigong Bagong Taon! Ikaw ang pinakamagandang nangyari sa taon ko—sana ikaw pa rin sa 2027 at sa lahat ng susunod pa.',
      'Happy 2027! Pasimple lang \'to, pero sana alam mong lagi kang kasama sa wish ko ngayong bagong taon.',
    ],
  },
  single: {
    id: 'single',
    label: 'Single',
    shortLabel: 'Single',
    emoji: '😎',
    badge: 'SINGLE & PROUD • 2027',
    hook: 'New me, same status',
    description: 'Self-love, peace of mind, at konting hugot',
    defaultPalette: 'aurora',
    accentColor: '#2dd4bf',
    cardBorder: '#06b6d4',
    cardGlow: 'linear-gradient(135deg, rgba(45, 212, 191, 0.22), rgba(6, 182, 212, 0.16))',
    defaultHirit: 'New year, new me. Same status.',
    hiritPool: [
      'New year, new me. Same status.',
      '2027 na—may 12 bilog na prutas, pero zero pa rin ang ka-holding hands. At least may peace of mind!',
      'Happy 2027! Self-love muna, pero kung may mabait at may stable job, open naman ang DMs.',
      'Hindi malamig ang bagong taon basta mainit ang sabaw ng nilaga at puno ang wallet.',
      'Single pa rin sa 2027? Okay lang—hindi naman kailangan ng jowa para kumain ng dalawang leche flan.',
    ],
    defaultMessage:
      'Happy 2027! Single man o taken, ikaw ang main character ng taon na \'to. Cheers sa mas malakas na glow-up, mas maraming ipon, at zero toxic energy!',
    messageIdeas: [
      'Happy 2027! Single man o taken, ikaw ang main character ng taon na \'to. Cheers sa mas malakas na glow-up, mas maraming ipon, at zero toxic energy!',
      'Manigong Bagong Taon! Sana ang 2027 mo ay puno ng travel, career wins, at masarap na tulog nang walang iniisip na red flag!',
      'Cheers sa 2027! Peace of mind first, plot twist second—deserve mo lahat ng magagandang bagay ngayong taon!',
    ],
  },
  katrabaho: {
    id: 'katrabaho',
    label: 'Katrabaho',
    shortLabel: 'Katrabaho',
    emoji: '💼',
    badge: 'WORK BESTIES • 2027',
    hook: 'Sahod parang fireworks',
    description: 'Para sa kasama sa deadlines, kape, at chismis sa pantry',
    defaultPalette: 'fiesta',
    accentColor: '#fb923c',
    cardBorder: '#eab308',
    cardGlow: 'linear-gradient(135deg, rgba(251, 146, 60, 0.24), rgba(234, 179, 8, 0.16))',
    defaultHirit:
      "Sana ang sahod, parang fireworks: pataas. Hindi 'yung isang putok, ubos.",
    hiritPool: [
      "Sana ang sahod, parang fireworks: pataas. Hindi 'yung isang putok, ubos.",
      "Happy 2027! Sana mas kaunti ang 'quick call' na dapat email na lang.",
      "Bagong taon na—sana approved lahat ng VL at walang 'pahabol bago mag-5 PM'.",
      "Cheers sa 2027! More sweldo, more bonus, less 'per my last email'.",
      'New Year na! Sana mas matibay pa sa kape natin ang promotion at increase mo sa 2027.',
    ],
    defaultMessage:
      'Happy New Year 2027! Salamat sa teamwork, tulungan sa deadlines, at mga tawanan sa gitna ng busy days. Sana mas mataas na sweldo at magaan na workload para sa atin ngayong taon!',
    messageIdeas: [
      'Happy New Year 2027! Salamat sa teamwork, tulungan sa deadlines, at mga tawanan sa gitna ng busy days. Sana mas mataas na sweldo at magaan na workload para sa atin ngayong taon!',
      'Manigong Bagong Taon, ka-work! Deserve natin ang mas malaking bonus, approved leaves, at zero Friday rush ngayong 2027!',
      'Cheers sa 2027! Salamat dahil mas bearable ang trabaho kapag kasama ka sa team. More wins this year!',
    ],
  },
  ofw: {
    id: 'ofw',
    label: 'OFW',
    shortLabel: 'OFW',
    emoji: '✈️',
    badge: 'MULA SA PINAS • 2027',
    hook: 'Kumain ka na ba? 🇵🇭',
    description: 'Mainit na yakap kahit magkaiba ang time zone',
    defaultPalette: 'rainbow',
    accentColor: '#60a5fa',
    cardBorder: '#38bdf8',
    cardGlow: 'linear-gradient(135deg, rgba(96, 165, 250, 0.24), rgba(56, 189, 248, 0.18))',
    defaultHirit:
      "Malayo man ang putukan, dinig pa rin namin ang 'kumain ka na ba?'",
    hiritPool: [
      "Malayo man ang putukan, dinig pa rin namin ang 'kumain ka na ba?'",
      'Happy 2027! Iba man ang time zone, iisa pa rin ang dasal at pagmamahal mula sa Pinas.',
      'Kahit video call lang ang Media Noche, kumpleto pa rin ang puso basta kasama ka.',
      'Bagong taon na—hindi man sabay ang countdown, sabay pa rin ang pangarap natin.',
      'Saludo sa sipag at sakripisyo mo! Sana mas malapit na ang susunod na uwi mo sa 2027.',
    ],
    defaultMessage:
      'Happy New Year 2027! Laging mag-ingat diyan, huwag magpapagutom, at magpahinga rin kapag may oras. Sobrang proud kami sa\'yo at miss na miss ka na namin dito sa Pinas!',
    messageIdeas: [
      'Happy New Year 2027! Laging mag-ingat diyan, huwag magpapagutom, at magpahinga rin kapag may oras. Sobrang proud kami sa\'yo at miss na miss ka na namin dito sa Pinas!',
      'Manigong Bagong Taon kahit malayo! Yakap na mahigpit mula sa Pinas—nawa\'y laging ligtas, malusog, at masagana ang 2027 mo diyan.',
      'Happy 2027! Bawat sakripisyo mo ay hindi nasasayang. Sana ngayong taon, mas magaan ang trabaho at puno ka ng saya!',
    ],
  },
};

export const PALETTE_ORDER: PaletteId[] = [
  'fiesta',
  'gold',
  'neon',
  'kilig',
  'aurora',
  'rainbow',
];

export const PALETTES: Record<PaletteId, FireworkPalette> = {
  fiesta: {
    id: 'fiesta',
    label: 'Fiesta Classic',
    swatches: ['#facc15', '#ef4444', '#38bdf8', '#4ade80'],
    burstColors: ['#fde047', '#f97316', '#ef4444', '#38bdf8', '#4ade80', '#f472b6'],
    textColors: ['#fef08a', '#fb923c', '#38bdf8'],
    skyTop: '#050819',
    skyMid: '#0f163b',
    skyHorizon: '#231942',
  },
  gold: {
    id: 'gold',
    label: 'Gold & Crimson',
    swatches: ['#fef08a', '#f59e0b', '#dc2626', '#fffbeb'],
    burstColors: ['#fef08a', '#fbbf24', '#f59e0b', '#ef4444', '#fb7185', '#fff7ed'],
    textColors: ['#fef08a', '#fbbf24', '#ffffff'],
    skyTop: '#090612',
    skyMid: '#1c1026',
    skyHorizon: '#381523',
  },
  neon: {
    id: 'neon',
    label: 'Neon Nights',
    swatches: ['#22d3ee', '#e879f9', '#a855f7', '#facc15'],
    burstColors: ['#22d3ee', '#e879f9', '#c084fc', '#38bdf8', '#f43f5e', '#fde047'],
    textColors: ['#67e8f9', '#f0abfc', '#fef08a'],
    skyTop: '#05061a',
    skyMid: '#140c38',
    skyHorizon: '#2c1252',
  },
  kilig: {
    id: 'kilig',
    label: 'Kilig Rose',
    swatches: ['#fb7185', '#f472b6', '#fde047', '#f9a8d4'],
    burstColors: ['#fb7185', '#f472b6', '#f9a8d4', '#fda4af', '#fef08a', '#c084fc'],
    textColors: ['#fbcfe8', '#fda4af', '#fef08a'],
    skyTop: '#100618',
    skyMid: '#260d30',
    skyHorizon: '#47153d',
  },
  aurora: {
    id: 'aurora',
    label: 'Tropical Aurora',
    swatches: ['#2dd4bf', '#38bdf8', '#a3e635', '#facc15'],
    burstColors: ['#2dd4bf', '#38bdf8', '#4ade80', '#a3e635', '#67e8f9', '#fef08a'],
    textColors: ['#5eead4', '#7dd3fc', '#fef08a'],
    skyTop: '#04101c',
    skyMid: '#092338',
    skyHorizon: '#103b4a',
  },
  rainbow: {
    id: 'rainbow',
    label: 'All-Out Rainbow',
    swatches: ['#fb7185', '#facc15', '#4ade80', '#60a5fa'],
    burstColors: ['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#c084fc'],
    textColors: ['#fef08a', '#67e8f9', '#f9a8d4'],
    skyTop: '#07091e',
    skyMid: '#141942',
    skyHorizon: '#271c4d',
  },
};

export function isVersionId(value: unknown): value is VersionId {
  return typeof value === 'string' && value in VERSIONS;
}

export function isPaletteId(value: unknown): value is PaletteId {
  return typeof value === 'string' && value in PALETTES;
}

export function pickRandomHirit(
  versionId: VersionId,
  excludeCurrent?: string,
  rng: () => number = Math.random
): string {
  const pool = VERSIONS[versionId].hiritPool;
  const candidates = excludeCurrent
    ? pool.filter((line) => line.trim() !== excludeCurrent.trim())
    : pool;
  const list = candidates.length > 0 ? candidates : pool;
  const idx = Math.floor(rng() * list.length) % list.length;
  return list[idx];
}
