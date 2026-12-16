import React, { useState, useRef } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Move } from 'lucide-react';

export const MapViewer: React.FC = () => {
    const [scale, setScale] = useState(1);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [startPos, setStartPos] = useState({ x: 0, y: 0 });
    const pinchStartDistRef = useRef<number | null>(null);
    const pinchStartScaleRef = useRef<number>(1);
    const containerRef = useRef<HTMLDivElement>(null);

    const clampPosition = (x: number, y: number, currentScale: number) => {
        if (!containerRef.current || currentScale <= 1) {
            return { x: 0, y: 0 };
        }
        const { offsetWidth, offsetHeight } = containerRef.current;
        const limitX = (offsetWidth * (currentScale - 1)) / 2;
        const limitY = (offsetHeight * (currentScale - 1)) / 2;
        return {
            x: Math.max(-limitX, Math.min(limitX, x)),
            y: Math.max(-limitY, Math.min(limitY, y)),
        };
    };

    const getTouchDistance = (touches: React.TouchList) => {
        const dx = touches[0].clientX - touches[1].clientX;
        const dy = touches[0].clientY - touches[1].clientY;
        return Math.hypot(dx, dy);
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        if (scale <= 1) return;
        e.preventDefault();
        setIsDragging(true);
        setDragStart({ x: e.clientX, y: e.clientY });
        setStartPos({ x: position.x, y: position.y });
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging || scale <= 1) return;
        e.preventDefault();
        const deltaX = e.clientX - dragStart.x;
        const deltaY = e.clientY - dragStart.y;
        setPosition(clampPosition(startPos.x + deltaX, startPos.y + deltaY, scale));
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const handleTouchStart = (e: React.TouchEvent) => {
        if (e.touches.length === 2) {
            pinchStartDistRef.current = getTouchDistance(e.touches);
            pinchStartScaleRef.current = scale;
            setIsDragging(false);
            return;
        }
        if (e.touches.length === 1 && scale > 1) {
            const touch = e.touches[0];
            setIsDragging(true);
            setDragStart({ x: touch.clientX, y: touch.clientY });
            setStartPos({ x: position.x, y: position.y });
        }
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (e.touches.length === 2 && pinchStartDistRef.current) {
            const dist = getTouchDistance(e.touches);
            const nextScale = Math.max(
                1,
                Math.min(4, pinchStartScaleRef.current * (dist / pinchStartDistRef.current))
            );
            setScale(nextScale);
            setPosition((prev) => clampPosition(prev.x, prev.y, nextScale));
            return;
        }
        if (e.touches.length === 1 && isDragging && scale > 1) {
            const touch = e.touches[0];
            const deltaX = touch.clientX - dragStart.x;
            const deltaY = touch.clientY - dragStart.y;
            setPosition(clampPosition(startPos.x + deltaX, startPos.y + deltaY, scale));
        }
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        if (e.touches.length < 2) {
            pinchStartDistRef.current = null;
        }
        if (e.touches.length === 0) {
            setIsDragging(false);
        }
    };

    const handleZoomIn = () => setScale((prev) => Math.min(prev + 0.5, 4));

    const handleZoomOut = () => {
        setScale((prev) => {
            const next = Math.max(prev - 0.5, 1);
            setPosition((curr) => clampPosition(curr.x, curr.y, next));
            return next;
        });
    };

    const handleReset = () => {
        setScale(1);
        setPosition({ x: 0, y: 0 });
    };

    return (
        <div
            ref={containerRef}
            className={`relative w-full rounded-2xl border-4 border-trimera-gold/50 overflow-hidden shadow-2xl group bg-trimera-forest/10 select-none ${
                scale > 1 ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-default touch-pan-y'
            }`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
        >
            {/* Map Controls */}
            <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex flex-col gap-2 bg-trimera-stone/90 p-1.5 sm:p-2 rounded-lg border border-trimera-stoneDark shadow-lg backdrop-blur-sm">
                <button
                    onClick={handleZoomIn}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="p-2.5 sm:p-2 hover:bg-trimera-gold hover:text-trimera-forest rounded transition-colors"
                    title="Zoom In"
                    aria-label="Aproximar mapa"
                >
                    <ZoomIn size={20} />
                </button>
                <button
                    onClick={handleZoomOut}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="p-2.5 sm:p-2 hover:bg-trimera-gold hover:text-trimera-forest rounded transition-colors"
                    title="Zoom Out"
                    aria-label="Afastar mapa"
                >
                    <ZoomOut size={20} />
                </button>
                <button
                    onClick={handleReset}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="p-2.5 sm:p-2 hover:bg-trimera-gold hover:text-trimera-forest rounded transition-colors"
                    title="Reset View"
                    aria-label="Resetar visualização do mapa"
                >
                    <RotateCcw size={20} />
                </button>
            </div>

            {/* Drag Hint (Only visible when zoomed) */}
            <div
                className={`
        absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-20 bg-trimera-forest/85 text-trimera-gold px-3 py-1 rounded-full text-xs font-ui uppercase tracking-widest pointer-events-none transition-opacity flex items-center gap-2
        ${scale > 1 ? 'opacity-100' : 'opacity-0'}
      `}
            >
                <Move size={12} /> Arraste para explorar
            </div>

            {/* Map Image */}
            <div
                className="w-full h-auto flex items-center justify-center transition-transform duration-100 ease-out origin-center"
                style={{
                    transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                }}
            >
                <img
                    src="https://i.imgur.com/1uXlSPB.jpeg"
                    alt="Mapa de Trimera"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none select-none drop-shadow-2xl block"
                />
            </div>
        </div>
    );
};
