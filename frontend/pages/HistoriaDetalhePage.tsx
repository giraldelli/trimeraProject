import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft as IconeVoltar, BookOpen as IconeLivro, Scroll as IconePergaminho, Clock as IconeRelogio } from 'lucide-react';
import { SectionHeader } from '../components/SectionHeader';
import { useContent } from '../context/ContentContext';
import { HistoriaJoelGinaPage } from './HistoriaJoelGinaPage';

export const HistoriaDetalhePage: React.FC = () => {
  const { storyId } = useParams<{ storyId: string }>();
  const { stories } = useContent();

  if (storyId === 'joel-e-gina') {
    return <HistoriaJoelGinaPage />;
  }

  const story = stories.find((s) => s.id === storyId);

  if (!story) {
    return (
      <div className="min-h-screen bg-trimera-stone bg-noise pt-28 sm:pt-36 lg:pt-48 pb-24 sm:pb-32 px-4 sm:px-6 page-transition">
        <div className="max-w-3xl mx-auto text-center space-y-6 bg-white p-12 rounded-2xl border border-trimera-stoneDark shadow-xl">
          <h1 className="font-title text-4xl text-trimera-forest">História não encontrada</h1>
          <p className="font-body text-lg text-trimera-textMain/75">
            O pergaminho solicitado não está mais disponível nos arquivos de Trimera.
          </p>
          <Link
            to="/historias"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-trimera-forest text-trimera-gold font-ui font-bold text-sm uppercase tracking-wider"
          >
            <IconeVoltar size={18} /> Voltar para Histórias
          </Link>
        </div>
      </div>
    );
  }

  const paragraphs = story.content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-trimera-stone bg-noise pt-28 sm:pt-36 lg:pt-48 pb-24 sm:pb-32 px-4 sm:px-6 page-transition">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <Link
            to="/historias"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-trimera-stoneDark text-trimera-forest hover:bg-trimera-gold/20 hover:text-trimera-goldHover transition-all font-ui font-bold text-sm tracking-widest uppercase shadow-sm group"
          >
            <IconeVoltar size={18} className="group-hover:-translate-x-1 transition-transform" />
            Voltar para Histórias
          </Link>
        </div>

        <SectionHeader
          title={story.title}
          subtitle={story.subtitle}
          icon={<IconeLivro className="w-8 h-8" />}
        />

        <article className="bg-trimera-forest text-trimera-stone p-8 md:p-14 rounded-2xl shadow-2xl relative overflow-hidden border border-trimera-forestLight/20 mb-12">
          <div className="absolute top-0 right-0 w-96 h-96 bg-trimera-gold/10 rounded-full blur-3xl -mr-48 -mt-48 pointer-events-none"></div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-trimera-gold/20 pb-6 mb-8 relative z-10">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-trimera-gold/15 text-trimera-gold border border-trimera-gold/30 text-xs font-ui font-semibold uppercase tracking-wider">
                <IconePergaminho size={14} /> {story.category}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-trimera-stone/80 text-xs font-ui">
                <IconeRelogio size={14} /> {story.readTime}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-ui text-trimera-stone/70">
              {story.tags.map((tag, idx) => (
                <span key={idx} className="bg-black/25 px-3 py-1 rounded-md">
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="font-body text-lg leading-relaxed text-justify relative z-10 text-trimera-stone/90 space-y-6">
            {paragraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
};
