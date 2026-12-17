import { CharacterEntry, LoreEntry, StoryEntry } from '../types';
import { LoreStore } from '../context/ContentContext';

export interface SiteContentSnapshot {
  characters: CharacterEntry[];
  stories: StoryEntry[];
  lore: LoreStore;
}

export interface SiteLoreMatch {
  source: string;
  text: string;
  score: number;
}

const STOP_WORDS = new Set([
  'que', 'quem', 'qual', 'quais', 'como', 'onde', 'quando', 'porque', 'por',
  'para', 'com', 'sem', 'sobre', 'entre', 'dos', 'das', 'nos', 'nas', 'aos',
  'uma', 'uns', 'umas', 'ele', 'ela', 'eles', 'elas', 'sao', 'era', 'foi',
  'ser', 'estar', 'tem', 'ter', 'fale', 'conte', 'diga', 'explica', 'explique',
  'trimera', 'historia',
]);

const EXTRA_SITE_PAGES: { source: string; text: string }[] = [
  {
    source: 'Página: Lendários',
    text: 'O título de Lendário é outorgado àqueles audazes o suficiente para adentrar as antigas e misteriosas masmorras deixadas por reinos e civilizações esquecidas, como os Primogênitos e os Gudans. Apenas 0,01% dos desafiantes consegue retornar com vida.',
  },
  {
    source: 'Página: Poderes',
    text: 'Os poderes em Trimera manifestam-se através do domínio das energias fundamentais, permitindo técnicas marciais, feitiçaria elemental, manipulações astrais, luz branca e escuridão negra.',
  },
  {
    source: 'Página: Tatuagens',
    text: 'As tatuagens rúnicas e místicas em Trimera funcionam como selos permanentes gravados na pele para canalizar energia, ampliar atributos físicos ou selar maldições antigas.',
  },
  {
    source: 'Página: Especializações',
    text: 'As especializações representam os caminhos de maestria de combate e magia em Trimera, como estilos marciais únicos, boticários, escudeiros, atiradores e mestres elementais.',
  },
];

export function normalizeSearchTerms(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function buildSiteEntries(snapshot: SiteContentSnapshot): { source: string; text: string }[] {
  const entries: { source: string; text: string }[] = [...EXTRA_SITE_PAGES];

  for (const story of snapshot.stories) {
    entries.push({
      source: `História: ${story.title}`,
      text: `${story.title} — ${story.subtitle}. ${story.summary}\n${story.content}`,
    });
  }

  for (const char of snapshot.characters) {
    entries.push({
      source: `Personagem: ${char.name}`,
      text: `${char.name} (${char.role}). ${char.description}\n${char.fullStory}`,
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
        item.effects ? `Efeitos: ${item.effects.join(' ')}` : '',
        item.stats ? `Domínio: ${item.stats.Dominio || ''} | Símbolo: ${item.stats.Simbolo || ''}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      entries.push({
        source: `${label}: ${item.title}`,
        text: `${item.title}\n${details}`,
      });
    }
  }

  return entries;
}

/**
 * Busca primeiro nos conteúdos presentes no próprio site.
 */
export function searchSiteLore(prompt: string, snapshot: SiteContentSnapshot): SiteLoreMatch[] {
  const terms = normalizeSearchTerms(prompt);
  if (terms.length === 0) return [];

  const entries = buildSiteEntries(snapshot);
  const matches: SiteLoreMatch[] = [];

  for (const entry of entries) {
    const normalizedSource = normalizeSearchTerms(entry.source).join(' ');
    const normalizedText = normalizeSearchTerms(entry.text).join(' ');
    let score = 0;

    for (const term of terms) {
      if (normalizedSource.includes(term)) {
        score += 4;
      } else if (normalizedText.includes(term)) {
        score += 1;
      }
    }

    if (score > 0) {
      matches.push({ source: entry.source, text: entry.text, score });
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, 5);
}
