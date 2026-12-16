import React, { useState, useRef } from 'react';
import { SignInButton } from '@clerk/react';
import {
  ShieldAlert,
  BookOpen,
  Users,
  Layers,
  Plus,
  Pencil,
  Trash2,
  Download,
  Upload,
  RotateCcw,
  Save,
  X,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { SectionHeader } from '../components/SectionHeader';
import { useIsAdmin, ADMIN_EMAIL } from '../hooks/useIsAdmin';
import { useContent } from '../context/ContentContext';
import { CharacterEntry, LoreCategory, LoreEntry, StoryEntry } from '../types';

type AdminTab = 'historias' | 'personagens' | 'conteudos';

const LORE_CATEGORY_LABELS: { id: LoreCategory; label: string }[] = [
  { id: 'deuses', label: 'Deuses' },
  { id: 'energias', label: 'Energias' },
  { id: 'entidades', label: 'Entidades' },
  { id: 'reinos', label: 'Reinos' },
  { id: 'regioes', label: 'Regiões' },
  { id: 'racas', label: 'Raças' },
  { id: 'civilizacao', label: 'Civilização' },
];

const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;

export const AdminPage: React.FC = () => {
  const { isAdmin, isLoaded, isSignedIn, userEmail } = useIsAdmin();
  const {
    characters,
    stories,
    lore,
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
  } = useContent();

  const [activeTab, setActiveTab] = useState<AdminTab>('historias');
  const [selectedCategory, setSelectedCategory] = useState<LoreCategory>('deuses');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estado do formulário de História
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [storyForm, setStoryForm] = useState({
    title: '',
    subtitle: '',
    category: 'Crônicas',
    readTime: '4 min de leitura',
    summary: '',
    content: '',
    tagsText: '#Trimera',
    featured: false,
  });

  // Estado do formulário de Personagem
  const [editingCharId, setEditingCharId] = useState<string | null>(null);
  const [charForm, setCharForm] = useState<CharacterEntry>({
    id: '',
    name: '',
    role: '',
    description: '',
    fullStory: '',
    image: '',
    attributes: { sabedoria: 50, forcaFisica: 50, forcaMagica: 50, defesa: 50, tecnica: 50 },
  });

  // Estado do formulário de Conteúdo (Lore)
  const [editingLoreIndex, setEditingLoreIndex] = useState<number | null>(null);
  const [loreForm, setLoreForm] = useState({
    title: '',
    description: '',
    effectsText: '',
    dominio: '',
    simbolo: '',
  });

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-trimera-stone bg-noise pt-28 sm:pt-36 lg:pt-48 pb-24 sm:pb-32 px-4 sm:px-6 flex items-center justify-center">
        <p className="font-title text-2xl text-trimera-forest">Verificando permissões...</p>
      </div>
    );
  }

  if (!isSignedIn || !isAdmin) {
    return (
      <div className="min-h-screen bg-trimera-stone bg-noise pt-28 sm:pt-36 lg:pt-48 pb-24 sm:pb-32 px-4 sm:px-6 page-transition">
        <div className="max-w-2xl mx-auto bg-trimera-forest text-trimera-stone p-10 md:p-14 rounded-2xl shadow-2xl border border-trimera-gold/40 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-trimera-gold/15 border border-trimera-gold flex items-center justify-center text-trimera-gold">
            <Lock size={36} />
          </div>
          <h1 className="font-title text-4xl text-trimera-gold">Acesso Restrito ao Admin</h1>
          <p className="font-body text-lg text-trimera-stone/85 leading-relaxed">
            Apenas a conta administradora (<span className="text-trimera-gold font-semibold">{ADMIN_EMAIL}</span>) possui permissão para adicionar, editar ou remover histórias e conteúdos. Todos os demais usuários possuem acesso apenas para leitura.
          </p>
          {isSignedIn && userEmail && (
            <p className="text-sm font-ui text-amber-200 bg-amber-950/50 border border-amber-400/30 rounded-lg px-4 py-2 inline-block">
              Sessão atual: {userEmail} — Permissão: Apenas leitura
            </p>
          )}
          {!isSignedIn && (
            <div className="pt-2">
              <SignInButton mode="modal">
                <button className="px-8 py-3 rounded-xl bg-trimera-gold text-trimera-forest font-ui font-bold uppercase tracking-wider hover:bg-trimera-goldHover transition-colors shadow-lg">
                  Entrar como Administrador
                </button>
              </SignInButton>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- Handlers de História ---
  const resetStoryForm = () => {
    setEditingStoryId(null);
    setStoryForm({
      title: '',
      subtitle: '',
      category: 'Crônicas',
      readTime: '4 min de leitura',
      summary: '',
      content: '',
      tagsText: '#Trimera',
      featured: false,
    });
  };

  const handleSaveStory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyForm.title.trim() || !storyForm.summary.trim() || !storyForm.content.trim()) {
      notify('err', 'Preencha título, resumo e conteúdo da história.');
      return;
    }
    const tags = storyForm.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const entry: StoryEntry = {
      id: editingStoryId ?? slugify(storyForm.title),
      title: storyForm.title.trim(),
      subtitle: storyForm.subtitle.trim() || 'Crônica de Trimera',
      category: storyForm.category.trim() || 'Crônicas',
      readTime: storyForm.readTime.trim() || '4 min de leitura',
      summary: storyForm.summary.trim(),
      content: storyForm.content.trim(),
      tags: tags.length > 0 ? tags : ['#Trimera'],
      featured: storyForm.featured,
    };

    if (editingStoryId) {
      updateStory(editingStoryId, entry);
      notify('ok', `História "${entry.title}" atualizada!`);
    } else {
      addStory(entry);
      notify('ok', `História "${entry.title}" adicionada!`);
    }
    resetStoryForm();
  };

  const startEditStory = (s: StoryEntry) => {
    setEditingStoryId(s.id);
    setStoryForm({
      title: s.title,
      subtitle: s.subtitle,
      category: s.category,
      readTime: s.readTime,
      summary: s.summary,
      content: s.content,
      tagsText: s.tags.join(', '),
      featured: Boolean(s.featured),
    });
  };

  // --- Handlers de Personagem ---
  const resetCharForm = () => {
    setEditingCharId(null);
    setCharForm({
      id: '',
      name: '',
      role: '',
      description: '',
      fullStory: '',
      image: '',
      attributes: { sabedoria: 50, forcaFisica: 50, forcaMagica: 50, defesa: 50, tecnica: 50 },
    });
  };

  const handleSaveCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!charForm.name.trim() || !charForm.role.trim() || !charForm.description.trim()) {
      notify('err', 'Preencha nome, título/função e descrição curta do personagem.');
      return;
    }
    const entry: CharacterEntry = {
      ...charForm,
      id: editingCharId ?? slugify(charForm.name),
      name: charForm.name.trim(),
      role: charForm.role.trim(),
      description: charForm.description.trim(),
      fullStory: charForm.fullStory.trim() || charForm.description.trim(),
      image: charForm.image?.trim() || undefined,
    };

    if (editingCharId) {
      updateCharacter(editingCharId, entry);
      notify('ok', `Personagem "${entry.name}" atualizado!`);
    } else {
      addCharacter(entry);
      notify('ok', `Personagem "${entry.name}" adicionado!`);
    }
    resetCharForm();
  };

  const startEditCharacter = (c: CharacterEntry) => {
    setEditingCharId(c.id);
    setCharForm({
      ...c,
      image: c.image ?? '',
      attributes: { ...c.attributes },
    });
  };

  // --- Handlers de Conteúdo (Lore) ---
  const resetLoreForm = () => {
    setEditingLoreIndex(null);
    setLoreForm({ title: '', description: '', effectsText: '', dominio: '', simbolo: '' });
  };

  const handleSaveLore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loreForm.title.trim()) {
      notify('err', 'Preencha o título do conteúdo.');
      return;
    }

    const effects = loreForm.effectsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const stats: Record<string, string> = {};
    if (loreForm.dominio.trim()) stats.Dominio = loreForm.dominio.trim();
    if (loreForm.simbolo.trim()) stats.Simbolo = loreForm.simbolo.trim();

    const entry: LoreEntry = {
      title: loreForm.title.trim(),
      description: loreForm.description.trim(),
      ...(effects.length > 0 ? { effects } : {}),
      ...(Object.keys(stats).length > 0 ? { stats } : {}),
    };

    if (editingLoreIndex !== null) {
      updateLoreItem(selectedCategory, editingLoreIndex, entry);
      notify('ok', `Item "${entry.title}" atualizado!`);
    } else {
      addLoreItem(selectedCategory, entry);
      notify('ok', `Item "${entry.title}" adicionado!`);
    }
    resetLoreForm();
  };

  const startEditLore = (item: LoreEntry, idx: number) => {
    setEditingLoreIndex(idx);
    setLoreForm({
      title: item.title,
      description: item.description,
      effectsText: item.effects ? item.effects.join('\n') : '',
      dominio: item.stats?.Dominio ?? '',
      simbolo: item.stats?.Simbolo ?? '',
    });
  };

  // --- Backup JSON ---
  const handleExport = () => {
    const dataStr = exportContentJson();
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trimera-conteudo-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    notify('ok', 'Backup JSON exportado!');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importContentJson(String(reader.result ?? ''));
      if (result.ok) {
        notify('ok', 'Conteúdos importados com sucesso!');
      } else {
        notify('err', result.error ?? 'Falha ao importar JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-trimera-stone bg-noise pt-28 sm:pt-36 lg:pt-48 pb-24 sm:pb-32 px-4 sm:px-6 page-transition">
      <div className="max-w-6xl mx-auto space-y-10">
        <SectionHeader
          title="Painel do Administrador"
          subtitle={`Gerenciamento de histórias, personagens e conteúdos (${userEmail})`}
          icon={<ShieldAlert className="w-8 h-8" />}
        />

        {/* Barra de Backup e Feedback */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-trimera-forest text-trimera-stone p-4 rounded-xl border border-trimera-gold/30 shadow-lg">
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-trimera-gold text-trimera-forest font-ui font-bold text-xs uppercase tracking-wider hover:bg-trimera-goldHover transition-colors"
            >
              <Download size={15} /> Exportar JSON
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 text-trimera-stone font-ui font-bold text-xs uppercase tracking-wider hover:bg-white/20 transition-colors"
            >
              <Upload size={15} /> Importar JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <button
            onClick={() => {
              if (window.confirm('Restaurar todos os conteúdos para o padrão original?')) {
                resetToDefaults();
                notify('ok', 'Conteúdos restaurados ao padrão original.');
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-400/40 text-red-200 font-ui font-bold text-xs uppercase tracking-wider hover:bg-red-500/20 transition-colors"
          >
            <RotateCcw size={15} /> Restaurar Padrões
          </button>
        </div>

        {feedback && (
          <div
            className={`p-4 rounded-xl border font-ui font-semibold text-sm flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-900/90 text-emerald-100 border-emerald-400/40'
                : 'bg-red-900/90 text-red-100 border-red-400/40'
            }`}
          >
            <CheckCircle2 size={18} />
            {feedback.text}
          </div>
        )}

        {/* Abas */}
        <div className="flex flex-wrap gap-3">
          {[
            { id: 'historias' as AdminTab, label: `Histórias (${stories.length})`, icon: BookOpen },
            { id: 'personagens' as AdminTab, label: `Personagens (${characters.length})`, icon: Users },
            { id: 'conteudos' as AdminTab, label: 'Demais Conteúdos', icon: Layers },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl font-ui font-bold text-sm uppercase tracking-wider transition-all shadow-sm ${
                activeTab === tab.id
                  ? 'bg-trimera-gold text-trimera-forest'
                  : 'bg-white text-trimera-forest border border-trimera-stoneDark hover:bg-trimera-gold/15'
              }`}
            >
              <tab.icon size={17} /> {tab.label}
            </button>
          ))}
        </div>

        {/* ABA HISTÓRIAS */}
        {activeTab === 'historias' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleSaveStory}
              className="lg:col-span-5 bg-white p-6 rounded-2xl border border-trimera-stoneDark shadow-lg space-y-4 h-fit"
            >
              <h3 className="font-title text-2xl text-trimera-forest flex items-center gap-2">
                <Plus size={20} className="text-trimera-gold" />
                {editingStoryId ? 'Editar História' : 'Nova História'}
              </h3>

              <input
                type="text"
                placeholder="Título da história *"
                value={storyForm.title}
                onChange={(e) => setStoryForm({ ...storyForm, title: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />
              <input
                type="text"
                placeholder="Subtítulo"
                value={storyForm.subtitle}
                onChange={(e) => setStoryForm({ ...storyForm, subtitle: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Categoria"
                  value={storyForm.category}
                  onChange={(e) => setStoryForm({ ...storyForm, category: e.target.value })}
                  className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
                />
                <input
                  type="text"
                  placeholder="Tempo de leitura"
                  value={storyForm.readTime}
                  onChange={(e) => setStoryForm({ ...storyForm, readTime: e.target.value })}
                  className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
                />
              </div>
              <textarea
                rows={3}
                placeholder="Resumo para o card *"
                value={storyForm.summary}
                onChange={(e) => setStoryForm({ ...storyForm, summary: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />
              <textarea
                rows={6}
                placeholder="História completa (separe parágrafos com linha em branco) *"
                value={storyForm.content}
                onChange={(e) => setStoryForm({ ...storyForm, content: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />
              <input
                type="text"
                placeholder="Tags separadas por vírgula (ex: #Alquimia, #Trimera)"
                value={storyForm.tagsText}
                onChange={(e) => setStoryForm({ ...storyForm, tagsText: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />
              <label className="flex items-center gap-2 text-sm font-ui text-trimera-forest cursor-pointer">
                <input
                  type="checkbox"
                  checked={storyForm.featured}
                  onChange={(e) => setStoryForm({ ...storyForm, featured: e.target.checked })}
                />
                Marcar como Destaque
              </label>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-trimera-forest text-trimera-gold font-ui font-bold text-xs uppercase tracking-wider hover:bg-trimera-forestLight transition-colors"
                >
                  <Save size={16} /> {editingStoryId ? 'Salvar Alterações' : 'Adicionar História'}
                </button>
                {editingStoryId && (
                  <button
                    type="button"
                    onClick={resetStoryForm}
                    className="px-4 py-3 rounded-xl border border-trimera-stoneDark text-trimera-textMain font-ui text-xs uppercase font-bold"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {stories.map((story) => (
                <div
                  key={story.id}
                  className="bg-white p-6 rounded-2xl border border-trimera-stoneDark shadow-sm flex flex-col sm:flex-row justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-title text-xl text-trimera-forest">{story.title}</h4>
                      {story.featured && (
                        <span className="text-[10px] font-ui font-bold uppercase px-2 py-0.5 rounded bg-trimera-gold text-trimera-forest">
                          Destaque
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-ui text-trimera-gold font-semibold uppercase tracking-wider">
                      {story.category} • {story.readTime}
                    </p>
                    <p className="font-body text-sm text-trimera-textMain/80 line-clamp-2">{story.summary}</p>
                  </div>

                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <button
                      onClick={() => startEditStory(story)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-trimera-stone text-trimera-forest hover:bg-trimera-gold/30 font-ui text-xs font-bold uppercase"
                    >
                      <Pencil size={14} /> Editar
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Remover a história "${story.title}"?`)) {
                          deleteStory(story.id);
                          notify('ok', `História "${story.title}" removida.`);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 font-ui text-xs font-bold uppercase"
                    >
                      <Trash2 size={14} /> Excluir
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ABA PERSONAGENS */}
        {activeTab === 'personagens' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleSaveCharacter}
              className="lg:col-span-5 bg-white p-6 rounded-2xl border border-trimera-stoneDark shadow-lg space-y-4 h-fit"
            >
              <h3 className="font-title text-2xl text-trimera-forest flex items-center gap-2">
                <Plus size={20} className="text-trimera-gold" />
                {editingCharId ? 'Editar Personagem' : 'Novo Personagem'}
              </h3>

              <input
                type="text"
                placeholder="Nome do personagem *"
                value={charForm.name}
                onChange={(e) => setCharForm({ ...charForm, name: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />
              <input
                type="text"
                placeholder="Título / Papel (ex: O Guardião) *"
                value={charForm.role}
                onChange={(e) => setCharForm({ ...charForm, role: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />
              <input
                type="text"
                placeholder="URL da imagem (opcional)"
                value={charForm.image ?? ''}
                onChange={(e) => setCharForm({ ...charForm, image: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />
              <textarea
                rows={2}
                placeholder="Descrição curta para o card *"
                value={charForm.description}
                onChange={(e) => setCharForm({ ...charForm, description: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />
              <textarea
                rows={5}
                placeholder="História completa"
                value={charForm.fullStory}
                onChange={(e) => setCharForm({ ...charForm, fullStory: e.target.value })}
                className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
              />

              <div className="grid grid-cols-2 gap-3 pt-1">
                {(
                  [
                    ['sabedoria', 'Sabedoria'],
                    ['forcaFisica', 'Força Física'],
                    ['forcaMagica', 'Força Mágica'],
                    ['defesa', 'Defesa'],
                    ['tecnica', 'Técnica'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="text-xs font-ui font-bold text-trimera-forest flex flex-col gap-1">
                    {label}: {charForm.attributes[key]}
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={charForm.attributes[key]}
                      onChange={(e) =>
                        setCharForm({
                          ...charForm,
                          attributes: { ...charForm.attributes, [key]: Number(e.target.value) },
                        })
                      }
                    />
                  </label>
                ))}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-trimera-forest text-trimera-gold font-ui font-bold text-xs uppercase tracking-wider hover:bg-trimera-forestLight transition-colors"
                >
                  <Save size={16} /> {editingCharId ? 'Salvar Alterações' : 'Adicionar Personagem'}
                </button>
                {editingCharId && (
                  <button
                    type="button"
                    onClick={resetCharForm}
                    className="px-4 py-3 rounded-xl border border-trimera-stoneDark text-trimera-textMain font-ui text-xs uppercase font-bold"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 space-y-3 max-h-[800px] overflow-y-auto pr-1">
              {characters.map((char) => (
                <div
                  key={char.id}
                  className="bg-white p-5 rounded-2xl border border-trimera-stoneDark shadow-sm flex justify-between items-start gap-4"
                >
                  <div>
                    <h4 className="font-title text-xl text-trimera-forest">{char.name}</h4>
                    <p className="text-xs font-ui text-trimera-gold font-semibold uppercase tracking-wider mb-1">
                      {char.role}
                    </p>
                    <p className="font-body text-sm text-trimera-textMain/80 line-clamp-2">{char.description}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => startEditCharacter(char)}
                      className="p-2 rounded-lg bg-trimera-stone text-trimera-forest hover:bg-trimera-gold/30"
                      title="Editar"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Remover "${char.name}"?`)) {
                          deleteCharacter(char.id);
                          notify('ok', `Personagem "${char.name}" removido.`);
                        }
                      }}
                      className="p-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100"
                      title="Excluir"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ABA DEMAIS CONTEÚDOS */}
        {activeTab === 'conteudos' && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {LORE_CATEGORY_LABELS.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    resetLoreForm();
                  }}
                  className={`px-4 py-2 rounded-lg font-ui font-bold text-xs uppercase tracking-wider transition-all ${
                    selectedCategory === cat.id
                      ? 'bg-trimera-forest text-trimera-gold'
                      : 'bg-white text-trimera-forest border border-trimera-stoneDark hover:bg-trimera-gold/15'
                  }`}
                >
                  {cat.label} ({lore[cat.id].length})
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={handleSaveLore}
                className="lg:col-span-5 bg-white p-6 rounded-2xl border border-trimera-stoneDark shadow-lg space-y-4 h-fit"
              >
                <h3 className="font-title text-2xl text-trimera-forest flex items-center gap-2">
                  <Plus size={20} className="text-trimera-gold" />
                  {editingLoreIndex !== null ? 'Editar Item' : 'Novo Item'} em{' '}
                  {LORE_CATEGORY_LABELS.find((c) => c.id === selectedCategory)?.label}
                </h3>

                <input
                  type="text"
                  placeholder="Título *"
                  value={loreForm.title}
                  onChange={(e) => setLoreForm({ ...loreForm, title: e.target.value })}
                  className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
                />
                <textarea
                  rows={4}
                  placeholder="Descrição"
                  value={loreForm.description}
                  onChange={(e) => setLoreForm({ ...loreForm, description: e.target.value })}
                  className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
                />

                {selectedCategory === 'energias' && (
                  <textarea
                    rows={4}
                    placeholder="Efeitos (1 por linha)"
                    value={loreForm.effectsText}
                    onChange={(e) => setLoreForm({ ...loreForm, effectsText: e.target.value })}
                    className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
                  />
                )}

                {selectedCategory === 'deuses' && (
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Domínio (ex: Fogo)"
                      value={loreForm.dominio}
                      onChange={(e) => setLoreForm({ ...loreForm, dominio: e.target.value })}
                      className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Símbolo (ex: Fênix)"
                      value={loreForm.simbolo}
                      onChange={(e) => setLoreForm({ ...loreForm, simbolo: e.target.value })}
                      className="w-full p-3 rounded-lg border border-trimera-stoneDark bg-trimera-stone/30 font-body text-sm"
                    />
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-trimera-forest text-trimera-gold font-ui font-bold text-xs uppercase tracking-wider hover:bg-trimera-forestLight transition-colors"
                  >
                    <Save size={16} /> {editingLoreIndex !== null ? 'Salvar Alterações' : 'Adicionar Item'}
                  </button>
                  {editingLoreIndex !== null && (
                    <button
                      type="button"
                      onClick={resetLoreForm}
                      className="px-4 py-3 rounded-xl border border-trimera-stoneDark text-trimera-textMain font-ui text-xs uppercase font-bold"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </form>

              <div className="lg:col-span-7 space-y-3 max-h-[700px] overflow-y-auto pr-1">
                {lore[selectedCategory].length === 0 && (
                  <div className="bg-white p-8 rounded-2xl border border-trimera-stoneDark text-center font-body text-trimera-textMain/60">
                    Nenhum item cadastrado nesta categoria ainda.
                  </div>
                )}
                {lore[selectedCategory].map((item, idx) => (
                  <div
                    key={`${item.title}-${idx}`}
                    className="bg-white p-5 rounded-2xl border border-trimera-stoneDark shadow-sm flex justify-between items-start gap-4"
                  >
                    <div>
                      <h4 className="font-title text-xl text-trimera-forest">{item.title}</h4>
                      {item.description && (
                        <p className="font-body text-sm text-trimera-textMain/80 line-clamp-2 mt-1">
                          {item.description}
                        </p>
                      )}
                      {item.effects && item.effects.length > 0 && (
                        <p className="text-xs font-ui text-trimera-gold font-semibold mt-1">
                          {item.effects.length} efeito(s) cadastrado(s)
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => startEditLore(item, idx)}
                        className="p-2 rounded-lg bg-trimera-stone text-trimera-forest hover:bg-trimera-gold/30"
                        title="Editar"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Remover "${item.title}"?`)) {
                            deleteLoreItem(selectedCategory, idx);
                            notify('ok', `Item "${item.title}" removido.`);
                          }
                        }}
                        className="p-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100"
                        title="Excluir"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
