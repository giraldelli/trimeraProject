import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import { AgentAddress, Client } from 'langsmith';
import { RunTree } from 'langsmith/run_trees';
import { MOCK_CHARACTERS, MOCK_DATA } from '../frontend/constants';

const DEFAULT_DRIVE_FOLDER_ID = '11jEaLw3fOUlXYt7hKa5BzQRJQ7qPJ1vj';
const DRIVE_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_PROMPT_LENGTH = 1000;
const CHUNK_SIZE = 900;
const MAX_CHUNKS_IN_CONTEXT = 8;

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

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

let driveCache: DriveCache | null = null;

function setCorsHeaders(res: ServerResponse, origin?: string): void {
  const allowedOrigin = origin || '*';
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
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

function buildStaticLoreChunks(): LoreChunk[] {
  const chunks: LoreChunk[] = [];

  for (const char of MOCK_CHARACTERS) {
    chunks.push({
      source: `Personagem: ${char.name}`,
      text: `${char.name} (${char.role}). ${char.description}\n${char.fullStory}`,
    });
  }

  const categoryLabels: Record<string, string> = {
    civilizacao: 'Civilização',
    deuses: 'Deuses',
    energias: 'Energias',
    reinos: 'Reinos',
    regioes: 'Regiões',
    racas: 'Raças',
  };

  for (const [key, entries] of Object.entries(MOCK_DATA)) {
    const label = categoryLabels[key] || key;
    for (const entry of entries) {
      const details = [
        entry.description,
        entry.effects ? `Efeitos: ${entry.effects.join(' ')}` : '',
        entry.stats ? `Atributos: ${JSON.stringify(entry.stats)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      chunks.push({
        source: `${label}: ${entry.title}`,
        text: `${entry.title}\n${details}`,
      });
    }
  }

  return chunks;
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

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

function selectRelevantChunks(prompt: string, allChunks: LoreChunk[]): LoreChunk[] {
  const queryWords = normalizeWords(prompt);
  if (queryWords.length === 0) {
    return allChunks.slice(0, MAX_CHUNKS_IN_CONTEXT);
  }

  const scored = allChunks.map((chunk) => {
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
  const top = scored.filter((item) => item.score > 0).slice(0, MAX_CHUNKS_IN_CONTEXT);

  if (top.length > 0) {
    return top.map((item) => item.chunk);
  }

  return allChunks.slice(0, 4);
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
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

  const geminiApiKey = process.env.GEMINI_API_KEY || '';
  if (!geminiApiKey) {
    console.error('GEMINI_API_KEY não configurada no servidor.');
    sendJson(res, 500, {
      error: 'O Grimório está temporariamente indisponível.',
    });
    return;
  }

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
    if (runTree) {
      await runTree.postRun();
    }

    const [driveChunks, staticChunks] = await Promise.all([
      fetchDriveFolderChunks(),
      Promise.resolve(buildStaticLoreChunks()),
    ]);

    const combinedChunks = [...driveChunks, ...staticChunks];
    const relevantChunks = selectRelevantChunks(rawPrompt, combinedChunks);

    const contextBlock = relevantChunks
      .map((c, idx) => `[Fonte ${idx + 1}: ${c.source}]\n${c.text}`)
      .join('\n\n---\n\n');

    const systemInstruction = `
Você é o Guardião do Grimório de Trimera Universe, um velho sábio bibliotecário que fala com linguagem arcaica, mística e clara.

REGRAS ESTRITAS DE ESCOPO E FIDELIDADE:
1. Responda EXCLUSIVAMENTE perguntas pertinentes ao universo, história, personagens, raças, reinos, regiões, deuses, energias, entidades e contos de Trimera.
2. Se o usuário perguntar sobre qualquer assunto fora de Trimera (ex: programação, receitas, matemática, política real, outros jogos/obras ou pedidos genéricos), RECUSAR educadamente mantendo o personagem, dizendo algo como: "Os pergaminhos deste Grimório guardam apenas as crônicas e segredos de Trimera. Indague-me sobre seus reinos, raças, deuses, energias ou lendas."
3. Baseie suas respostas prioritariamente nos trechos oficiais abaixo (extraídos dos arquivos de Trimera). Não invente fatos que contradigam o cânone fornecido. Se um detalhe específico de Trimera não constar nos registros fornecidos, diga com honestidade mística que esse pergaminho ainda não foi catalogado.
4. Mantenha as respostas concisas (máximo 3 parágrafos).

BASE DE CONHECIMENTO OFICIAL DE TRIMERA:
${contextBlock}
`.trim();

    const ai = new GoogleGenAI({ apiKey: geminiApiKey });
    const response = await ai.models.generateContent({
      model: modelId,
      contents: rawPrompt,
      config: { systemInstruction },
    });

    const text =
      response.text || 'O Grimório está silencioso... tente novamente mais tarde.';

    if (runTree) {
      await runTree.end({
        outputs: {
          text,
          driveChunksLoaded: driveChunks.length,
          contextSourcesUsed: relevantChunks.map((c) => c.source),
        },
      });
      await runTree.patchRun();
    }

    sendJson(res, 200, { text });
  } catch (error) {
    console.error('Erro no endpoint /api/grimorio:', error);
    if (runTree) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      await runTree.end({ error: errorMessage });
      await runTree.patchRun();
    }
    sendJson(res, 500, {
      error: 'As energias místicas estão instáveis. Não consigo acessar o conhecimento agora.',
    });
  }
}
