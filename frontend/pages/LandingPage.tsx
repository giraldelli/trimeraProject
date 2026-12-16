
import React from 'react';
import { Link } from 'react-router-dom';
import { Crown, ArrowRight, Castle, Zap, ScrollText } from 'lucide-react';

export const LandingPage = () => {
    return (
        <div className="min-h-screen font-body page-transition">
            {/* Hero */}
            <section className="relative min-h-[100dvh] pt-24 pb-16 sm:pt-32 sm:pb-20 flex items-center justify-center overflow-hidden">
                {/* Background Image with Overlay */}
                <div className="absolute inset-0 z-0">
                    <img
                        src="/hero-bg.jpg"
                        alt="Paisagem de Trimera"
                        className="w-full h-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-trimera-forest/55 mix-blend-multiply"></div>
                    <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/35 to-trimera-stone"></div>
                </div>

                <div className="relative z-10 text-center px-4 sm:px-6 max-w-4xl mx-auto mt-4 sm:mt-12 md:mt-20">
                    <div className="inline-block animate-pulse mb-3 sm:mb-5">
                        <Crown className="w-10 h-10 sm:w-14 sm:h-14 text-trimera-gold mx-auto drop-shadow-lg" />
                    </div>
                    <h1 className="font-logo text-5xl sm:text-7xl md:text-9xl text-trimera-stone mb-4 sm:mb-6 tracking-wide drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)]">
                        Trimera
                    </h1>
                    <p className="font-body text-base sm:text-xl md:text-2xl text-trimera-stone/95 mb-8 sm:mb-10 leading-relaxed drop-shadow-md border-l-4 border-trimera-gold pl-4 sm:pl-6 text-left md:text-center md:border-l-0 md:border-t-4 md:pt-5 bg-black/45 p-4 sm:p-6 rounded-xl backdrop-blur-sm">
                        "Onde as árvores sussurram profecias antigas e as pedras dos castelos guardam os segredos dos deuses esquecidos."
                    </p>

                    <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center items-center">
                        <Link to="/reinos-e-regioes#regioes" className="group relative px-6 sm:px-8 py-3.5 sm:py-4 bg-trimera-gold text-trimera-forest font-ui font-bold text-sm sm:text-base uppercase tracking-wider rounded-xl overflow-hidden hover:bg-trimera-goldHover transition-all shadow-lg hover:shadow-trimera-gold/50 w-full sm:w-auto text-center">
                            <span className="relative z-10 flex items-center justify-center gap-2">
                                Explorar o Mapa <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                            </span>
                        </Link>
                        <Link to="/personagens" className="px-6 sm:px-8 py-3.5 sm:py-4 bg-black/35 border-2 border-trimera-stone text-trimera-stone font-ui font-bold text-sm sm:text-base uppercase tracking-wider rounded-xl hover:bg-trimera-stone hover:text-trimera-forest transition-all w-full sm:w-auto text-center backdrop-blur-sm">
                            Conhecer Lendas
                        </Link>
                    </div>
                </div>
            </section>

            {/* Features Preview */}
            <section className="py-16 sm:py-24 md:py-32 bg-trimera-stone bg-noise relative">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-12">
                    {[
                        { icon: Castle, title: "Reinos", desc: "Fortalezas erguidas sobre alicerces de magia.", link: "/reinos-e-regioes#reinos" },
                        { icon: Zap, title: "Energia Vital", desc: "O fluxo que conecta toda a vida e matéria.", link: "/energias" },
                        { icon: ScrollText, title: "Arquivos Antigos", desc: "Pergaminhos que contam a verdade do universo.", link: "/historias" }
                    ].map((feature, idx) => (
                        <Link key={idx} to={feature.link} className="block h-full group">
                            <div className="h-full p-8 bg-white rounded-2xl shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 border border-trimera-stoneDark text-center cursor-pointer">
                                <div className="w-20 h-20 mx-auto bg-trimera-stone rounded-full flex items-center justify-center mb-6 group-hover:bg-trimera-gold transition-colors duration-500">
                                    <feature.icon className="w-10 h-10 text-trimera-forest" />
                                </div>
                                <h3 className="font-title text-2xl text-trimera-forest mb-4 group-hover:text-trimera-gold transition-colors">{feature.title}</h3>
                                <p className="font-body text-lg text-trimera-textMain/80">{feature.desc}</p>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>
        </div>
    );
};
