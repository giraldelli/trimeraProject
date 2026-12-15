import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { MOCK_CHARACTERS, MOCK_DATA } from '../constants';
import { CharacterEntry, LoreCategory, LoreEntry, StoryEntry } from '../types';

const STORAGE_KEY = 'trimera_cms_content_v1';

export const DEFAULT_STORIES: StoryEntry[] = [
  {
    id: 'joel-e-gina',
    title: 'Joel e Gina',
    subtitle: 'O Compêndio da Sobrevivência & A Revolução dos Boticários',
    category: 'Alquimia & Cavernas',
    readTime: '5 min de leitura',
    summary:
      'Dois aventureiros obstinados que aceitam contratos arriscados nas tavernas e centros de guilda para juntar ouro e financiar um livro de poções definitivo. Enfrentando os manuais fraudulentos vendidos nos bazares e o preconceito sangrento que enxerga curandeiros como uma “subclasse descartável” nas masmorras, Joel e Gina desafiam a força bruta para que nenhum guerreiro seja deixado para morrer nas profundezas.',
    content: [
      'Joel e Gina compartilhavam uma rotina que a grande maioria dos combatentes de Trimera preferiria esquecer: a dura e ingrata jornada das missões de caça, escolta e reconhecimento, aceitas nos balcões empoeirados das tavernas marginais e nos centros de contratação de aventureiros. Diferente dos mercenários comuns — que prontamente esbanjavam seus pagamentos em canecas de hidromel barato, jogatinas clandestinas ou lâminas pomposas —, cada moeda de cobre e prata amealhada pela dupla tinha uma destinação sagrada: financiar os insumos, vidrarias e a pesquisa empírica para um livro de poções definitivo que estavam produzindo.',
      'Esses manuais e livretos de poções eram extremamente comuns nos centros comerciais e bazares populares de Trimera, vendidos a preços irrisórios em bancas de quinquilharias. No entanto, todos compartilhavam uma característica infame: eram uma completa farsa. Prometiam fórmulas para regeneração vital, vigor ou restauração de mana, mas eram raríssimas aquelas que surtiam real efeito prático além de um fraco alívio psicológico.',
      'O que mais revoltava Joel e Gina, todavia, era a ausência total das fórmulas verdadeiramente vitais. Nenhum desses panfletos ensinava o tratamento de neurotoxinas e venenos fulminantes, a reversão de paralisias motoras ou a neutralização de atordoamentos arcanos provocados por choques e golpes sísmicos. Muito menos continham elixires de combate autênticos — misturas capazes de conferir aceleração de reflexos, incremento imediato de força bruta ou enrijecimento corporal defensivo para enfrentar as feras das profundezas.',
      'A grande meta da dupla era reunir recursos suficientes para publicar e distribuir esse tratado de forma oficial na entrada de todas as cavernas e postos de expedição autorizados. Trimera registra milhares de incursões diárias rumo a complexos subterrâneos e masmorras inexploradas; nelas, incontáveis guerreiros perdem a vida não pela covardia ou inaptidão física, mas pelo avanço impiedoso de venenos sem antídoto e pela carência de tônicos de resposta rápida no instante do combate.',
      'Contudo, além da escassez de ouro, Joel e Gina colidiam frontalmente contra a arrogância cega que contaminava as guildas. Muitos combatentes se recusavam categoricamente a transportar frascos, queixando-se de que o peso extra atrapalhava a agilidade e que seria inviável manipular vidros frágeis durante o clamor das espadas. Pior ainda: o ato de recorrer a frascos curativos era taxado com desdém como "coisa de fracote".',
      'Essa mentalidade cobrava um preço sangrento e desumano. Estatisticamente, nas expedições que contratavam um boticário ou curandeiro encarregado de carregar poções, o grupo quase invariavelmente regressava desfalcado — sem o próprio especialista. Enxergados como uma “subclasse descartável”, eram abandonados pelos combatentes no menor sinal de emboscada.',
      'Cientes dessa realidade impiedosa, Joel e Gina transformaram suas próprias vidas em uma cruzada. Com recipientes ergonômicos de saque rápido, dosagens concentradas e receitas testadas na própria carne em cavernas inexploradas, eles buscam provar que a verdadeira coragem não reside em morrer por orgulho, mas em dominar o conhecimento necessário para que todos regressem vivos da escuridão.',
    ].join('\n\n'),
    tags: ['#PoçõesVerdadeiras', '#MasmorrasDeTrimera', '#FimDaSubclasse'],
    featured: true,
  },
];

export type LoreStore = Record<LoreCategory, LoreEntry[]>;

interface PersistedContent {
  characters: CharacterEntry[];
  stories: StoryEntry[];
  lore: LoreStore;
}

function getDefaultLore(): LoreStore {
  return {
    civilizacao: [...(MOCK_DATA.civilizacao ?? [])],
    deuses: [...(MOCK_DATA.deuses ?? [])],
    energias: [...(MOCK_DATA.energias ?? [])],
    entidades: [...(MOCK_DATA.entidades ?? [])],
    reinos: [...(MOCK_DATA.reinos ?? [])],
    regioes: [...(MOCK_DATA.regioes ?? [])],
    racas: [...(MOCK_DATA.racas ?? [])],
  };
}

function getDefaultContent(): PersistedContent {
  return {
    characters: [...MOCK_CHARACTERS],
    stories: [...DEFAULT_STORIES],
    lore: getDefaultLore(),
  };
}

function loadInitialContent(): PersistedContent {
  const defaults = getDefaultContent();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedContent>;
    return {
      characters: Array.isArray(parsed.characters) ? parsed.characters : defaults.characters,
      stories: Array.isArray(parsed.stories) ? parsed.stories : defaults.stories,
      lore: {
        ...defaults.lore,
        ...(parsed.lore ?? {}),
      },
    };
  } catch (error) {
    console.error('Erro ao carregar conteúdo salvo no localStorage:', error);
    return defaults;
  }
}

interface ContentContextValue {
  characters: CharacterEntry[];
  stories: StoryEntry[];
  lore: LoreStore;
  addCharacter: (character: CharacterEntry) => void;
  updateCharacter: (id: string, updated: CharacterEntry) => void;
  deleteCharacter: (id: string) => void;
  addStory: (story: StoryEntry) => void;
  updateStory: (id: string, updated: StoryEntry) => void;
  deleteStory: (id: string) => void;
  addLoreItem: (category: LoreCategory, item: LoreEntry) => void;
  updateLoreItem: (category: LoreCategory, index: number, updated: LoreEntry) => void;
  deleteLoreItem: (category: LoreCategory, index: number) => void;
  exportContentJson: () => string;
  importContentJson: (jsonText: string) => { ok: boolean; error?: string };
  resetToDefaults: () => void;
}

const ContentContext = createContext<ContentContextValue | undefined>(undefined);

export const ContentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [content, setContent] = useState<PersistedContent>(loadInitialContent);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(content));
    } catch (error) {
      console.error('Erro ao salvar conteúdo no localStorage:', error);
    }
  }, [content]);

  const addCharacter = useCallback((character: CharacterEntry) => {
    setContent((prev) => ({
      ...prev,
      characters: [character, ...prev.characters],
    }));
  }, []);

  const updateCharacter = useCallback((id: string, updated: CharacterEntry) => {
    setContent((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id === id ? updated : c)),
    }));
  }, []);

  const deleteCharacter = useCallback((id: string) => {
    setContent((prev) => ({
      ...prev,
      characters: prev.characters.filter((c) => c.id !== id),
    }));
  }, []);

  const addStory = useCallback((story: StoryEntry) => {
    setContent((prev) => ({
      ...prev,
      stories: [story, ...prev.stories],
    }));
  }, []);

  const updateStory = useCallback((id: string, updated: StoryEntry) => {
    setContent((prev) => ({
      ...prev,
      stories: prev.stories.map((s) => (s.id === id ? updated : s)),
    }));
  }, []);

  const deleteStory = useCallback((id: string) => {
    setContent((prev) => ({
      ...prev,
      stories: prev.stories.filter((s) => s.id !== id),
    }));
  }, []);

  const addLoreItem = useCallback((category: LoreCategory, item: LoreEntry) => {
    setContent((prev) => ({
      ...prev,
      lore: {
        ...prev.lore,
        [category]: [item, ...prev.lore[category]],
      },
    }));
  }, []);

  const updateLoreItem = useCallback((category: LoreCategory, index: number, updated: LoreEntry) => {
    setContent((prev) => ({
      ...prev,
      lore: {
        ...prev.lore,
        [category]: prev.lore[category].map((item, idx) => (idx === index ? updated : item)),
      },
    }));
  }, []);

  const deleteLoreItem = useCallback((category: LoreCategory, index: number) => {
    setContent((prev) => ({
      ...prev,
      lore: {
        ...prev.lore,
        [category]: prev.lore[category].filter((_, idx) => idx !== index),
      },
    }));
  }, []);

  const exportContentJson = useCallback(() => {
    return JSON.stringify(content, null, 2);
  }, [content]);

  const importContentJson = useCallback((jsonText: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<PersistedContent>;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'JSON inválido.' };
      }
      const defaults = getDefaultContent();
      setContent({
        characters: Array.isArray(parsed.characters) ? parsed.characters : defaults.characters,
        stories: Array.isArray(parsed.stories) ? parsed.stories : defaults.stories,
        lore: {
          ...defaults.lore,
          ...(parsed.lore ?? {}),
        },
      });
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Erro ao interpretar JSON.',
      };
    }
  }, []);

  const resetToDefaults = useCallback(() => {
    const defaults = getDefaultContent();
    setContent(defaults);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Erro ao limpar localStorage:', error);
    }
  }, []);

  return (
    <ContentContext.Provider
      value={{
        characters: content.characters,
        stories: content.stories,
        lore: content.lore,
        addCharacter,
        updateCharacter,
        deleteCharacter,
        addStory,
        updateStory,
        deleteStory,
        addLoreItem,
        updateLoreItem,
        deleteLoreItem,
        exportContentJson,
        importContentJson,
        resetToDefaults,
      }}
    >
      {children}
    </ContentContext.Provider>
  );
};

export function useContent(): ContentContextValue {
  const ctx = useContext(ContentContext);
  if (!ctx) {
    throw new Error('useContent deve ser usado dentro de ContentProvider');
  }
  return ctx;
}
