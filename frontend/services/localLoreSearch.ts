import { CharacterEntry, LoreCategory, LoreEntry, StoryEntry } from '../types';
import { LoreStore } from '../context/ContentContext';

export interface SiteContentSnapshot {
  characters: CharacterEntry[];
  stories: StoryEntry[];
  lore: LoreStore;
}

export type QuestionIntent = 'count_list' | 'story_origin' | 'entity_detail';

export interface SiteLoreMatch {
  source: string;
  title: string;
  text: string;
  summary: string;
  score: number;
}

export interface SiteSearchResult {
  intent: QuestionIntent;
  targetCategory?: LoreCategory | 'personagens' | 'historias';
  matches: SiteLoreMatch[];
  preformattedReply?: string;
}

const STOP_WORDS = new Set([
  'que', 'quem', 'qual', 'quais', 'quanto', 'quantas', 'quantos', 'como', 'onde',
  'quando', 'porque', 'por', 'para', 'com', 'sem', 'sobre', 'entre', 'dos', 'das',
  'nos', 'nas', 'aos', 'uma', 'uns', 'umas', 'ele', 'ela', 'eles', 'elas', 'sao',
  'era', 'foi', 'ser', 'estar', 'tem', 'ter', 'existem', 'existe', 'fale', 'conte',
  'diga', 'explica', 'explique', 'me', 'te', 'trimera',
]);

const CATEGORY_ALIASES: { key: LoreCategory | 'personagens' | 'historias'; label: string; keywords: string[] }[] = [
  { key: 'racas', label: 'Raças', keywords: ['raca', 'racas', 'especie', 'especies', 'povo', 'povos'] },
  { key: 'reinos', label: 'Reinos', keywords: ['reino', 'reinos', 'nacao', 'nacoes'] },
  { key: 'regioes', label: 'Regiões', keywords: ['regiao', 'regioes', 'continente', 'continentes'] },
  { key: 'deuses', label: 'Deuses', keywords: ['deus', 'deuses', 'divindade', 'divindades', 'panteao'] },
  { key: 'energias', label: 'Energias', keywords: ['energia', 'energias', 'mana', 'vital'] },
  { key: 'entidades', label: 'Entidades', keywords: ['entidade', 'entidades'] },
  { key: 'personagens', label: 'Personagens', keywords: ['personagem', 'personagens', 'heroi', 'herois', 'guerreiro', 'guerreiros', 'lenda', 'lendas'] },
  { key: 'historias', label: 'Histórias', keywords: ['historia', 'historias', 'conto', 'contos', 'cronica', 'cronicas'] },
  { key: 'civilizacao', label: 'Civilização', keywords: ['civilizacao', 'civilizacoes', 'ouro fosco'] },
];

const EXTRA_SITE_PAGES: { source: string; title: string; text: string }[] = [
  {
    source: 'Página: Lendários',
    title: 'Lendários',
    text: 'O título de Lendário é outorgado aos guerreiros audazes que adentram as antigas masmorras deixadas por civilizações esquecidas. Apenas 0,01% dos desafiantes retorna com vida dessas expedições anunciadas nos periódicos de Trimera.',
  },
  {
    source: 'Página: Poderes',
    title: 'Poderes',
    text: 'Os poderes em Trimera manifestam-se através do domínio das energias fundamentais, permitindo técnicas marciais, feitiçaria elemental, manipulações astrais, luz branca e escuridão negra.',
  },
  {
    source: 'Página: Tatuagens',
    title: 'Tatuagens',
    text: 'As tatuagens rúnicas e místicas em Trimera funcionam como selos permanentes gravados na pele para canalizar energia, ampliar atributos físicos ou selar maldições antigas.',
  },
  {
    source: 'Página: Especializações',
    title: 'Especializações',
    text: 'As especializações representam os caminhos de maestria de combate e magia em Trimera, como estilos marciais únicos, boticários, escudeiros, atiradores e mestres elementais.',
  },
];

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizeSearchTerms(text: string): string[] {
  return normalizeText(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function summarizeCleanly(text: string, maxSentences = 3): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const sentences = clean.match(/[^.!?]+[.!?]+/g);
  if (!sentences || sentences.length === 0) {
    return clean.length > 380 ? `${clean.slice(0, 380).trim()}...` : clean;
  }
  const picked = sentences.slice(0, maxSentences).join(' ').trim();
  return picked.length > 520 ? `${picked.slice(0, 520).trim()}...` : picked;
}

function detectIntent(prompt: string): {
  intent: QuestionIntent;
  targetCategory?: LoreCategory | 'personagens' | 'historias';
} {
  const normalized = normalizeText(prompt);

  const isCountOrList = /\b(quantas|quantos|quais|lista|liste|todos|todas)\b/.test(normalized);
  const isStoryOrigin = /\b(historia|origem|surgiu|criacao|era do ouro|mundo de trimera)\b/.test(normalized);

  let targetCategory: LoreCategory | 'personagens' | 'historias' | undefined;
  for (const cat of CATEGORY_ALIASES) {
    if (cat.keywords.some((kw) => new RegExp(`\\b${kw}\\b`).test(normalized))) {
      targetCategory = cat.key;
      break;
    }
  }

  if (isCountOrList && targetCategory) {
    return { intent: 'count_list', targetCategory };
  }
  if (isStoryOrigin) {
    return { intent: 'story_origin', targetCategory };
  }
  return { intent: 'entity_detail', targetCategory };
}

function pickVariantIndex(prompt: string): number {
  let hash = 0;
  for (let i = 0; i < prompt.length; i += 1) {
    hash = (hash * 31 + prompt.charCodeAt(i)) % 3;
  }
  return Math.abs(hash) % 3;
}

function buildCountListReply(
  prompt: string,
  category: LoreCategory | 'personagens' | 'historias',
  snapshot: SiteContentSnapshot
): { reply: string; matches: SiteLoreMatch[] } {
  const variant = pickVariantIndex(prompt);
  let titles: string[] = [];
  let label = '';

  if (category === 'personagens') {
    label = 'personagens e lendas';
    titles = snapshot.characters.map((c) => `${c.name} (${c.role})`);
  } else if (category === 'historias') {
    label = 'histórias catalogadas';
    titles = snapshot.stories.map((s) => s.title);
  } else {
    const found = CATEGORY_ALIASES.find((c) => c.key === category);
    label = (found?.label || category).toLowerCase();
    titles = (snapshot.lore[category] || []).map((item) => item.title);
  }

  const total = titles.length;
  const listText = titles.slice(0, 15).join(', ') + (titles.length > 15 ? `, entre outros (${titles.length} no total)` : '');

  const templates = [
    `Catalogamos com rigor exato ${total} registros de ${label} em nossas escrituras: ${listText}. Se desejares, escolhe um desses nomes e eu te revelarei a verdade que preservamos sobre ele.`,
    `Nossos escribas das academias — que raramente erram uma contagem, diga-se de passagem — registraram ${total} ${label} em Trimera: ${listText}. Qual deles desperta tua curiosidade agora?`,
    `Para ser inteiramente justo e preciso contigo: há ${total} ${label} catalogadas em nossos arquivos primordiais. Ei-las: ${listText}. Pergunta-me sobre qualquer uma delas.`,
  ];

  const matches: SiteLoreMatch[] = [
    {
      source: `Catálogo de ${label}`,
      title: `Total de ${label}: ${total}`,
      text: `Existem ${total} ${label} catalogadas em Trimera: ${titles.join(', ')}.`,
      summary: templates[variant],
      score: 100,
    },
  ];

  return { reply: templates[variant], matches };
}

function buildAllEntries(snapshot: SiteContentSnapshot): { source: string; title: string; text: string }[] {
  const entries: { source: string; title: string; text: string }[] = [
    {
      source: 'Crônica Fundamental: Trimera e a Era do Ouro Fosco',
      title: 'História de Trimera',
      text: 'As grandes cidades de Trimera não foram construídas apenas com pedra e argamassa, mas tecidas com a própria magia da terra na Era do Ouro Fosco. Sublimy Excelsior deu origem indireta ao universo a partir do vazio absoluto de Candor, estabelecendo a hierarquia astral e o florescimento da vida e das raças catalogadas pelos Primogênitos.',
    },
    ...EXTRA_SITE_PAGES,
  ];

  for (const story of snapshot.stories) {
    entries.push({
      source: `História: ${story.title}`,
      title: story.title,
      text: `${story.subtitle}. ${story.summary}\n${story.content}`,
    });
  }

  for (const char of snapshot.characters) {
    entries.push({
      source: `Personagem: ${char.name}`,
      title: char.name,
      text: `${char.name} é conhecido como ${char.role}. ${char.description} ${char.fullStory}`,
    });
  }

  const categoryLabels: Record<string, string> = {
    civilizacao: 'Civilização',
    deuses: 'Deuses',
    energias: 'Energias',
    entidades: 'Entidades',
    reinos: 'Reinos',
    regioes: 'Regiões',
    racas: 'Raças',
  };

  for (const [key, list] of Object.entries(snapshot.lore)) {
    const label = categoryLabels[key] || key;
    for (const item of list as LoreEntry[]) {
      const details = [
        item.description,
        item.effects ? `Seus principais efeitos são: ${item.effects.join(' ')}` : '',
        item.stats ? `Domínio: ${item.stats.Dominio || ''}. Símbolo: ${item.stats.Simbolo || ''}.` : '',
      ]
        .filter(Boolean)
        .join(' ');

      entries.push({
        source: `${label}: ${item.title}`,
        title: item.title,
        text: details,
      });
    }
  }

  return entries;
}

export function formatOptimizedReply(
  prompt: string,
  intent: QuestionIntent,
  match: SiteLoreMatch
): string {
  const variant = pickVariantIndex(prompt);
  const resumo = match.summary;

  if (intent === 'story_origin') {
    const templates = [
      `Observamos estes fatos há séculos. Sobre "${match.title}", eis o que registramos com total honestidade:\n\n${resumo}`,
      `Desde nosso isolamento, guardamos a memória exata de "${match.title}". Posso assegurar-te, sem exageros mortais, que assim ocorreu:\n\n${resumo}`,
      `Ah, "${match.title}"... Poucos mortais lembram os detalhes sem distorcer a verdade, mas nós os preservamos intactos:\n\n${resumo}`,
    ];
    return templates[variant];
  }

  const templates = [
    `Falo-te com a clareza de quem observa Trimera desde o alvorecer dos tempos. Sobre ${match.title}, registramos o seguinte:\n\n${resumo}`,
    `Em nome da justiça e da verdade que juramos preservar em nossas academias, eis o que consta sobre ${match.title}:\n\n${resumo}`,
    `Catalogamos ${match.title} com paciência milenar — e posso garantir que é um registro fascinante:\n\n${resumo}`,
  ];
  return templates[variant];
}

/**
 * Busca inteligente por intenção e palavras-chave nos conteúdos do próprio site.
 */
export function searchSiteLore(prompt: string, snapshot: SiteContentSnapshot): SiteSearchResult {
  const { intent, targetCategory } = detectIntent(prompt);

  if (intent === 'count_list' && targetCategory) {
    const { reply, matches } = buildCountListReply(prompt, targetCategory, snapshot);
    return {
      intent,
      targetCategory,
      matches,
      preformattedReply: reply,
    };
  }

  const terms = normalizeSearchTerms(prompt);
  const normalizedPrompt = normalizeText(prompt);
  const entries = buildAllEntries(snapshot);
  const scored: SiteLoreMatch[] = [];

  for (const entry of entries) {
    const normTitle = normalizeText(entry.title);
    const normSource = normalizeText(entry.source);
    const normBody = normalizeText(entry.text);

    let score = 0;

    // Correspondência exata ou forte no título principal (ex: "primogenitos" -> "Primogênitos")
    if (normTitle.length >= 4 && normalizedPrompt.includes(normTitle)) {
      score += 50;
    }

    for (const term of terms) {
      if (normTitle.includes(term)) {
        score += 20;
      } else if (normSource.includes(term)) {
        score += 8;
      } else if (normBody.includes(term)) {
        score += 2;
      }
    }

    // Se perguntou "história de trimera", prioriza a Crônica Fundamental
    if (intent === 'story_origin' && !terms.some((t) => t !== 'ouro' && t !== 'fosco') && normTitle.includes('trimera')) {
      score += 35;
    }

    if (score > 0) {
      scored.push({
        source: entry.source,
        title: entry.title,
        text: entry.text,
        summary: summarizeCleanly(entry.text, 3),
        score,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return { intent, targetCategory, matches: [] };
  }

  // Filtro anti-ruído: se houver um match muito forte no título (ex: Primogênitos = 20+),
  // descarta menções secundárias em outras páginas (ex: Lendários = 2)
  const topScore = scored[0].score;
  const focusedMatches = scored.filter((item, idx) => idx === 0 || item.score >= topScore * 0.5).slice(0, 3);

  return {
    intent,
    targetCategory,
    matches: focusedMatches,
    preformattedReply: formatOptimizedReply(prompt, intent, focusedMatches[0]),
  };
}
