import { SiteContentSnapshot, searchSiteLore } from './localLoreSearch';

const apiBaseUrl = (import.meta.env.VITE_GRIMORIO_API_URL || '').replace(/\/+$/, '');
const grimorioEndpoint = apiBaseUrl ? `${apiBaseUrl}/api/grimorio` : '/api/grimorio';

const PRIMOGENITOS_FALLBACK_MESSAGE =
  'Os antigos pergaminhos silenciam diante desta indagação, viajante. Tal conhecimento ainda não foi descoberto — ou sequer gravado — pelos Primogênitos, a raça suprema que escreve a grande escritura sagrada de todas as raças de Trimera. Até que suas mãos imortais registrem esse mistério nas tábuas do mundo, ele permanece oculto além do véu do tempo.';

interface GrimorioApiResponse {
  text?: string;
  error?: string;
}

export const generateLoreResponse = async (
  prompt: string,
  siteSnapshot?: SiteContentSnapshot
): Promise<string> => {
  const siteMatches = siteSnapshot ? searchSiteLore(prompt, siteSnapshot) : [];
  const siteContext = siteMatches.map((m) => ({ source: m.source, text: m.text }));

  try {
    const response = await fetch(grimorioEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt, siteContext }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Resposta não-JSON do servidor (${response.status})`);
    }

    const data = (await response.json()) as GrimorioApiResponse;

    if (!response.ok) {
      if (siteMatches.length > 0) {
        return formatSiteFallback(siteMatches[0].source, siteMatches[0].text);
      }
      return data.error || 'As energias místicas estão instáveis. Não consigo acessar o conhecimento agora.';
    }

    return data.text || PRIMOGENITOS_FALLBACK_MESSAGE;
  } catch (error) {
    console.error('Grimório API Error:', error);
    if (siteMatches.length > 0) {
      return formatSiteFallback(siteMatches[0].source, siteMatches[0].text);
    }
    return 'As energias místicas estão instáveis. Não consigo acessar o conhecimento agora.';
  }
};

function formatSiteFallback(source: string, text: string): string {
  const excerpt = text.length > 700 ? `${text.slice(0, 700).trim()}...` : text;
  return `Dos arquivos sagrados de Trimera (${source}):\n\n${excerpt}`;
}
