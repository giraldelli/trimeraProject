import { SiteContentSnapshot, searchSiteLore } from './localLoreSearch';

const apiBaseUrl = (import.meta.env.VITE_GRIMORIO_API_URL || '').replace(/\/+$/, '');
const grimorioEndpoint = apiBaseUrl ? `${apiBaseUrl}/api/grimorio` : '/api/grimorio';

const PRIMOGENITOS_FALLBACK_MESSAGE =
  'Serei inteiramente honesto contigo, viajante: nós, os Primogênitos, já catalogamos milênios de história em Trimera, mas esse registro específico ainda não foi descoberto nem gravado em nossa Grande Escritura. Até para a nossa paciência imortal, alguns mistérios ainda aguardam sua hora.';

interface GrimorioApiResponse {
  text?: string;
  error?: string;
}

export const generateLoreResponse = async (
  prompt: string,
  siteSnapshot?: SiteContentSnapshot
): Promise<string> => {
  const searchResult = siteSnapshot ? searchSiteLore(prompt, siteSnapshot) : null;
  const siteMatches = searchResult?.matches ?? [];
  const siteContext = siteMatches.map((m) => ({ source: m.source, text: m.text }));

  try {
    const response = await fetch(grimorioEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        intent: searchResult?.intent,
        siteContext,
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Resposta não-JSON do servidor (${response.status})`);
    }

    const data = (await response.json()) as GrimorioApiResponse;

    if (!response.ok) {
      if (searchResult?.preformattedReply) {
        return searchResult.preformattedReply;
      }
      return data.error || PRIMOGENITOS_FALLBACK_MESSAGE;
    }

    return data.text || searchResult?.preformattedReply || PRIMOGENITOS_FALLBACK_MESSAGE;
  } catch (error) {
    console.error('Grimório API Error:', error);
    if (searchResult?.preformattedReply) {
      return searchResult.preformattedReply;
    }
    return 'As energias místicas estão instáveis. Não consigo acessar o conhecimento agora.';
  }
};
