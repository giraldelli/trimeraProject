import React from 'react';
import { Trophy as IconeTrofeu } from 'lucide-react';
import { SectionHeader } from '../components/SectionHeader';
import { ContentCard } from '../components/ContentCard';

export const LendariosPage: React.FC = () => {
    return (
        <div className="relative min-h-screen bg-[#0f170f] pt-28 sm:pt-36 lg:pt-48 pb-24 sm:pb-32 px-4 sm:px-6 page-transition overflow-hidden">
            {/* Imagem de Fundo Proporcional (mantém resolução nativa de 1024x576 sem pixelação) */}
            <div className="fixed inset-0 z-0 pointer-events-none flex items-start justify-center bg-[#0f170f]">
                <div className="relative w-full max-w-[1024px] aspect-video mt-16 md:mt-20">
                    <img
                        src="/lendarios-bg.jpg"
                        alt="Guerreiros Lendários de Trimera"
                        className="w-full h-full object-cover object-center opacity-80"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-[#0f170f]/65 via-black/25 to-[#0f170f]"></div>
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0f170f] via-transparent to-[#0f170f]"></div>
                </div>

                {/* Guerreiro Solo na lateral esquerda inferior (resolução nativa 601x1024 sem upscaling) */}
                <div className="absolute bottom-0 left-0 w-[220px] sm:w-[280px] lg:w-[360px] xl:w-[420px] aspect-[601/1024]">
                    <img
                        src="/lendarios-guerreiro-bg.jpg"
                        alt="Guerreiro Lendário Solitário"
                        className="w-full h-full object-cover object-top opacity-40 md:opacity-65"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f170f] via-transparent to-[#0f170f]"></div>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#0f170f]"></div>
                    <div className="absolute inset-0 bg-gradient-to-l from-[#0f170f]/20 via-transparent to-[#0f170f]/60"></div>
                </div>

                {/* Guerreiro com Martelo na lateral direita (deslocado para fora do card para exibir armadura e capacete) */}
                <div className="absolute bottom-0 -right-16 sm:-right-24 md:-right-28 lg:-right-36 xl:-right-40 w-[340px] sm:w-[440px] md:w-[560px] lg:w-[680px] xl:w-[768px] aspect-[3/4]">
                    <img
                        src="/lendarios-martelo-bg.jpg"
                        alt="Guerreiro Lendário com Martelo"
                        className="w-full h-full object-cover object-top opacity-55 md:opacity-80"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f170f] via-transparent to-[#0f170f]"></div>
                    <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-[#0f170f]/85"></div>
                </div>
            </div>

            <div className="relative z-10 max-w-6xl mx-auto">
                <SectionHeader
                    title="Lendários"
                    subtitle="Os sobreviventes das profundezas e masmorras ancestrais de Trimera."
                    icon={<IconeTrofeu className="w-8 h-8" />}
                    titleColor="text-trimera-gold drop-shadow-lg"
                    subtitleColor="text-trimera-stone/90 drop-shadow-md"
                />

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
                    {/* Bloco de Lore Principal */}
                    <div className="lg:col-span-3 bg-trimera-forest/90 backdrop-blur-sm text-trimera-stone p-12 rounded-2xl shadow-2xl relative overflow-hidden border border-trimera-gold/25">
                        <div className="absolute top-0 right-0 w-96 h-96 bg-trimera-gold/5 rounded-full blur-3xl -mr-48 -mt-48 pointer-events-none"></div>
                        <h2 className="font-title text-4xl text-trimera-gold mb-8 relative z-10">O Título Lendário</h2>
                        <div className="font-body text-lg leading-relaxed gap-12 text-justify relative z-10 text-trimera-stone/90 space-y-6">
                            <p>
                                O título de Lendário é outorgado àqueles audazes o suficiente para adentrar as antigas e misteriosas masmorras deixadas por reinos e civilizações esquecidas, como os Primogênitos e os Gudans. Nestes abismos profundos, habitam guerreiros amaldiçoados, espíritos obsessores e armadilhas de magia ancestral — a forma mais perigosa de feitiçaria devido aos seus efeitos imprevisíveis e há muito esquecidos na atualidade.
                            </p>
                            <p>
                                Os indivíduos que carregam este título são imensamente respeitados, porém reservados. Em sua maioria, são guerreiros de poucas palavras e temperamento introspectivo, sobre os quais pouco se sabe. Afinal, buscar o título de Lendário exige abdicar da própria sanidade para marchar rumo a labirintos dos quais apenas 0,01% dos desafiantes consegue retornar com vida. Diante de tamanha provação, os poucos sobreviventes raramente exibem sua conquista ou discorrem sobre seus feitos, tratando o título muito mais como uma vitória pessoal de superação do que como uma distinção de status social.
                            </p>
                            <p>
                                Para mitigar os perigos e elevar as chances de sobrevivência, expedições de elite costumam ser organizadas por grupos de guerreiros, guildas ou clãs conceituados. Algumas dessas incursões às profundezas das masmorras são anunciadas publicamente nos periódicos e meios de comunicação de Trimera, permitindo que a população acompanhe a jornada. Um prazo estimado para o retorno é estabelecido com base nos raros relatos de expedições bem-sucedidas do passado. Assim, os curiosos e entusiastas se reúnem nos portões no início da jornada para incentivar ou zombar dos guerreiros, retornando ao final do prazo para saudar os raríssimos heróis que emergem como verdadeiras lendas vivas.
                            </p>
                        </div>
                    </div>

                    {/* Cards Complementares */}
                    <ContentCard title="Taxa de Sobrevivência (0,01%)" variant="stone">
                        Para se tornar um Lendário, é necessário abrir mão de parte da própria sanidade. Pouquíssimos guerreiros retornam vivos das profundezas das masmorras, tornando o título um selo raro de superação individual extrema.
                    </ContentCard>

                    <ContentCard title="Origem das Masmorras" variant="stone">
                        Esses labirintos subterrâneos guardam segredos de reinos há muito caídos e civilizações como os Primogênitos e Gudans. São repletos de magias obsoletas e guerreiros tragados pelo tempo.
                    </ContentCard>

                    <ContentCard title="A Mobilização Social" variant="stone">
                        As expedições são acompanhadas avidamente por jornais locais e pela população de Trimera, que se reúne para torcer, zombar ou aclamar os corajosos que adentram a escuridão.
                    </ContentCard>
                </div>
            </div>
        </div>
    );
};
