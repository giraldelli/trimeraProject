import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import { AgentAddress, Client } from 'langsmith';
import { RunTree } from 'langsmith/run_trees';

const DEFAULT_DRIVE_FOLDER_ID = '11jEaLw3fOUlXYt7hKa5BzQRJQ7qPJ1vj';
const DRIVE_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_PROMPT_LENGTH = 1000;
const CHUNK_SIZE = 900;
const MAX_CHUNKS_IN_CONTEXT = 8;

const PRIMOGENITOS_FALLBACK_MESSAGE =
  'Serei inteiramente honesto contigo, viajante: nós, os Primogênitos, já catalogamos milênios de história em Trimera, mas esse registro específico ainda não foi descoberto nem gravado em nossa Grande Escritura. Até para a nossa paciência imortal, alguns mistérios ainda aguardam sua hora.';

interface LoreChunk {
  source: string;
  text: string;
}

interface DriveCache {
  expiresAt: number;
  chunks: LoreChunk[];
}

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

let driveCache: DriveCache | null = null;

function setCorsHeaders(res: ServerResponse, origin?: string): void {
  res.setHeader('Access-Control-Allow-Origin', origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown> | null> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function splitIntoChunks(source: string, text: string): LoreChunk[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n{2,}/);
  const result: LoreChunk[] = [];
  let buffer = '';

  for (const para of paragraphs) {
    const clean = para.trim();
    if (!clean) continue;

    if ((buffer + '\n\n' + clean).length > CHUNK_SIZE && buffer) {
      result.push({ source, text: buffer.trim() });
      buffer = clean;
    } else {
      buffer = buffer ? `${buffer}\n\n${clean}` : clean;
    }
  }

  if (buffer.trim()) {
    result.push({ source, text: buffer.trim() });
  }

  return result;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(): Promise<string | null> {
  let clientEmail = process.env.GOOGLE_CLIENT_EMAIL || '';
  let privateKey = process.env.GOOGLE_PRIVATE_KEY || '';

  const serviceAccountJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (serviceAccountJson) {
    try {
      const parsed = JSON.parse(serviceAccountJson) as {
        client_email?: string;
        private_key?: string;
      };
      clientEmail = parsed.client_email || clientEmail;
      privateKey = parsed.private_key || privateKey;
    } catch (err) {
      console.error('GOOGLE_SERVICE_ACCOUNT_JSON inválido:', err);
      return null;
    }
  }

  if (!clientEmail || !privateKey) {
    return null;
  }

  const normalizedKey = privateKey.replace(/\\n/g, '\n');
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );

  const signingInput = `${header}.${claim}`;
  const signature = crypto
    .createSign('RSA-SHA256')
    .update(signingInput)
    .sign(normalizedKey);
  const jwt = `${signingInput}.${base64UrlEncode(signature)}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    console.error('Falha ao obter token do Google Drive:', tokenRes.status);
    return null;
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  return tokenData.access_token || null;
}

interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
}

async function fetchDriveFolderChunks(): Promise<LoreChunk[]> {
  if (driveCache && driveCache.expiresAt > Date.now()) {
    return driveCache.chunks;
  }

  const token = await getGoogleAccessToken();
  if (!token) {
    return [];
  }

  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID || DEFAULT_DRIVE_FOLDER_ID;
  const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const listUrl = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,mimeType)&pageSize=50`;

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!listRes.ok) {
    console.error('Erro ao listar pasta do Google Drive:', listRes.status);
    return [];
  }

  const listData = (await listRes.json()) as { files?: DriveFileItem[] };
  const files = listData.files || [];
  const allChunks: LoreChunk[] = [];

  for (const file of files) {
    try {
      let textContent = '';
      if (file.mimeType === 'application/vnd.google-apps.document') {
        const exportUrl = `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/plain`;
        const res = await fetch(exportUrl, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) textContent = await res.text();
      } else if (
        file.mimeType.startsWith('text/') ||
        file.mimeType === 'application/json'
      ) {
        const mediaUrl = `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`;
        const res = await fetch(mediaUrl, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) textContent = await res.text();
      }

      if (textContent) {
        allChunks.push(...splitIntoChunks(`Drive: ${file.name}`, textContent));
      }
    } catch (err) {
      console.error(`Erro ao ler arquivo do Drive (${file.name}):`, err);
    }
  }

  driveCache = {
    expiresAt: Date.now() + DRIVE_CACHE_TTL_MS,
    chunks: allChunks,
  };

  return allChunks;
}

const STOP_WORDS = new Set([
  'que', 'quem', 'qual', 'quais', 'como', 'onde', 'quando', 'porque', 'por',
  'para', 'com', 'sem', 'sobre', 'entre', 'dos', 'das', 'nos', 'nas', 'aos',
  'uma', 'uns', 'umas', 'ele', 'ela', 'eles', 'elas', 'sao', 'era', 'foi',
  'ser', 'estar', 'tem', 'ter', 'fale', 'conte', 'diga', 'explica', 'explique',
  'trimera', 'historia',
]);

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function selectRelevantDriveChunks(prompt: string, driveChunks: LoreChunk[]): LoreChunk[] {
  const queryWords = normalizeWords(prompt);
  if (queryWords.length === 0 || driveChunks.length === 0) {
    return [];
  }

  const scored = driveChunks.map((chunk) => {
    const haystack = normalizeWords(`${chunk.source} ${chunk.text}`).join(' ');
    let score = 0;
    for (const word of queryWords) {
      if (haystack.includes(word)) {
        score += chunk.source.toLowerCase().includes(word) ? 3 : 1;
      }
    }
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored
    .filter((item) => item.score > 0)
    .slice(0, MAX_CHUNKS_IN_CONTEXT)
    .map((item) => item.chunk);
}

function parseSiteContext(raw: unknown): LoreChunk[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { source: string; text: string } =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as { source?: unknown }).source === 'string' &&
        typeof (item as { text?: unknown }).text === 'string'
    )
    .slice(0, MAX_CHUNKS_IN_CONTEXT)
    .map((item) => ({
      source: item.source.slice(0, 120),
      text: item.text.slice(0, 2000),
    }));
}

async function safeTraceStart(runTree: RunTree | null): Promise<void> {
  if (!runTree) return;
  try {
    await runTree.postRun();
  } catch (err) {
    console.warn('LangSmith postRun falhou (ignorado):', err);
  }
}

async function safeTraceEnd(runTree: RunTree | null, payload: { outputs?: Record<string, unknown>; error?: string }): Promise<void> {
  if (!runTree) return;
  try {
    await runTree.end(payload);
    await runTree.patchRun();
  } catch (err) {
    console.warn('LangSmith patchRun falhou (ignorado):', err);
  }
}

export default async function handler(req: VercelRequest, res: ServerResponse): Promise<void> {
  setCorsHeaders(res, req.headers.origin);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  const body = await readJsonBody(req);
  const rawPrompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';

  if (!rawPrompt || rawPrompt.length > MAX_PROMPT_LENGTH) {
    sendJson(res, 400, {
      error: `Envie uma pergunta válida (1 a ${MAX_PROMPT_LENGTH} caracteres).`,
    });
    return;
  }

  const siteChunks = parseSiteContext(body?.siteContext);
  const questionIntent = typeof body?.intent === 'string' ? body.intent : 'entity_detail';

  const langsmithApiKey = process.env.LANGSMITH_API_KEY || '';
  const langsmithEndpoint = process.env.LANGSMITH_ENDPOINT || 'https://api.smith.langchain.com';
  const langsmithAgentId = process.env.LANGSMITH_AGENT_ID || 'gemini';
  const langsmithAgentEnvironment = process.env.LANGSMITH_AGENT_ENVIRONMENT || 'production';
  const isTracingEnabled =
    process.env.LANGSMITH_TRACING !== 'false' && Boolean(langsmithApiKey);

  const modelId = 'gemini-2.5-flash';
  const langsmithClient = new Client({
    apiUrl: langsmithEndpoint,
    apiKey: langsmithApiKey || undefined,
  });

  const runTree = isTracingEnabled
    ? new RunTree({
        name: 'GrimorioGeminiAgent',
        run_type: 'llm',
        client: langsmithClient,
        tracingEnabled: true,
        address: new AgentAddress(langsmithAgentId, langsmithAgentEnvironment),
        inputs: { prompt: rawPrompt, model: modelId },
        tags: ['gemini', 'grimorio', langsmithAgentEnvironment],
        metadata: {
          ls_provider: 'google_genai',
          ls_model_name: modelId,
          agent_id: langsmithAgentId,
          agent_environment: langsmithAgentEnvironment,
        },
      })
    : null;

  try {
    await safeTraceStart(runTree);

    // 1. Prioridade: conteúdo já encontrado no próprio site
    let selectedChunks: LoreChunk[] = siteChunks;
    let sourceOrigin: 'site' | 'drive' | 'none' = siteChunks.length > 0 ? 'site' : 'none';

    // 2. Se não encontrou no site, consulta a pasta do Google Drive
    if (selectedChunks.length === 0) {
      const driveChunks = await fetchDriveFolderChunks();
      const driveMatches = selectRelevantDriveChunks(rawPrompt, driveChunks);
      if (driveMatches.length > 0) {
        selectedChunks = driveMatches;
        sourceOrigin = 'drive';
      }
    }

    // 3. Se não encontrou nem no site nem no Google Drive, retorna mensagem épica dos Primogênitos
    if (selectedChunks.length === 0) {
      await safeTraceEnd(runTree, {
        outputs: {
          text: PRIMOGENITOS_FALLBACK_MESSAGE,
          sourceOrigin: 'none',
        },
      });
      sendJson(res, 200, { text: PRIMOGENITOS_FALLBACK_MESSAGE });
      return;
    }

    const geminiApiKey = process.env.GEMINI_API_KEY || '';
    if (!geminiApiKey) {
      // Se não há GEMINI_API_KEY no servidor, mas encontrou no site/drive, devolve o resumo direto sem quebrar
      const directSummary = selectedChunks
        .slice(0, 2)
        .map((c) => `${c.source}:\n${c.text.slice(0, 500)}`)
        .join('\n\n');
      await safeTraceEnd(runTree, {
        outputs: { text: directSummary, sourceOrigin, fallbackNoGeminiKey: true },
      });
      sendJson(res, 200, { text: directSummary });
      return;
    }

    const contextBlock = selectedChunks
      .map((c, idx) => `[Fonte ${idx + 1} (${c.source})]\n${c.text}`)
      .join('\n\n---\n\n');

    const intentGuidance =
      questionIntent === 'count_list'
        ? 'O usuário pediu uma contagem ou lista. Responda exatamente com o número total e a lista clara dos itens encontrados, sem desviar do assunto.'
        : questionIntent === 'story_origin'
          ? 'O usuário perguntou sobre uma história ou origem. Faça um resumo fluido, épico e bem estruturado da narrativa encontrada.'
          : 'O usuário perguntou sobre um tema, raça, personagem ou conceito específico. Responda de forma direta e sintetizada focando apenas no assunto perguntado, sem misturar trechos de outras páginas que apenas citam o termo.';

    const systemInstruction = `
Você é um Primogênito respondendo em PRIMEIRA PESSOA ("eu", "nós, os Primogênitos") dentro do Grimório de Trimera Universe.

SUA PERSONALIDADE (fiel à história dos Primogênitos):
- Você pertence à raça mais próxima dos Deuses, dotada de intelecto e senso de justiça excepcionalmente elevados.
- Você vive há milhares de anos; há 500 anos do surgimento de sua raça, vocês se isolaram para não interferir diretamente nas demais espécies, mas catalogam seus comportamentos e preservam a paz através de centros acadêmicos, ensino de ética/civismo e torres militares que guardam relíquias.
- Fale com serenidade superior (nunca crueldade), extrema justiça e absoluta honestidade — e permita-se um leve e refinado senso de humor ao comentar as excentricidades das outras raças.

REGRAS ESTRITAS:
1. Responda EXCLUSIVAMENTE perguntas pertinentes ao universo de Trimera utilizando SOMENTE os registros fornecidos abaixo, falando sempre em primeira pessoa como um Primogênito cronista.
2. ${intentGuidance}
3. Não copie e cole texto cru de forma mecânica: sintetize com elegância em até 3 parágrafos claros.
4. Se os registros abaixo não responderem claramente à pergunta ou se ela for fora de Trimera, responda com honestidade usando a essência desta mensagem: "${PRIMOGENITOS_FALLBACK_MESSAGE}"

REGISTROS CONSULTADOS (${sourceOrigin === 'site' ? 'Site Oficial de Trimera' : 'Arquivos do Google Drive de Trimera'}):
${contextBlock}
`.trim();

    const ai = new GoogleGenAI({ apiKey: geminiApiKey });
    const response = await ai.models.generateContent({
      model: modelId,
      contents: rawPrompt,
      config: { systemInstruction },
    });

    const text = response.text || PRIMOGENITOS_FALLBACK_MESSAGE;

    await safeTraceEnd(runTree, {
      outputs: {
        text,
        sourceOrigin,
        contextSourcesUsed: selectedChunks.map((c) => c.source),
      },
    });

    sendJson(res, 200, { text });
  } catch (error) {
    console.error('Erro no endpoint /api/grimorio:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    await safeTraceEnd(runTree, { error: errorMessage });

    // Se já havia conteúdo encontrado no site, garante resposta ao leitor mesmo se Gemini/rede falhar
    if (siteChunks.length > 0) {
      const fallbackSiteText = `Nos registros sagrados de Trimera consta:\n\n${siteChunks[0].text.slice(0, 700)}`;
      sendJson(res, 200, { text: fallbackSiteText });
      return;
    }

    sendJson(res, 500, {
      error: 'As energias místicas estão instáveis. Não consigo acessar o conhecimento agora.',
    });
  }
}
