const apiBaseUrl = (import.meta.env.VITE_GRIMORIO_API_URL || '').replace(/\/+$/, '');
const grimorioEndpoint = apiBaseUrl ? `${apiBaseUrl}/api/grimorio` : '/api/grimorio';

interface GrimorioApiResponse {
  text?: string;
  error?: string;
}

export const generateLoreResponse = async (prompt: string): Promise<string> => {
  try {
    const response = await fetch(grimorioEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt }),
    });

    const data = (await response.json()) as GrimorioApiResponse;

    if (!response.ok) {
      return data.error || 'As energias místicas estão instáveis. Não consigo acessar o conhecimento agora.';
    }

    return data.text || 'O Grimório está silencioso... tente novamente mais tarde.';
  } catch (error) {
    console.error('Grimório API Error:', error);
    return 'As energias místicas estão instáveis. Não consigo acessar o conhecimento agora.';
  }
};
