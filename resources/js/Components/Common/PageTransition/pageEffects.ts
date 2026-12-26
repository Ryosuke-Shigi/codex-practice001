type Options = { readonly duration?: number; readonly reverse?: boolean };

export type Zoom = Options & {
    readonly effect: 'zoom-fade' | 'pickup-zoom-in' | 'pickup-zoom-out';
    readonly x: number;
    readonly y: number;
    readonly scale: number;
    readonly arrival?: 'expand';
};

export type PageEffect = Zoom | (Options & { readonly effect: 'fade' | 'slide' });

export const fade = { cover: 'fade', duration: 240 } as const;
export const slide = { cover: 'slide', duration: 360 } as const;

// ピックアップは往復の区別に関係なく、出発と到着で同じ向きに動く。
const zooms = {
    'pickup-zoom-in': { scale: (_: Zoom, departing: boolean, factor: number) => departing ? factor : 1 / factor },
    'pickup-zoom-out': { scale: (_: Zoom, departing: boolean, factor: number) => departing ? 1 / factor : factor },
    'zoom-fade': {
        scale: (zoom: Zoom, departing: boolean, factor: number) =>
            zoom.reverse || (!departing && zoom.arrival === 'expand') ? 1 / factor : factor,
    },
};

export function zoomFrame(zoom: Zoom, departing: boolean) {
    const factor = departing ? zoom.scale : Math.sqrt(zoom.scale);
    const scale = zooms[zoom.effect].scale(zoom, departing, factor);
    // 縮小時、支点から最も遠い辺も覆うのに必要な、縮小前の片側の余白率。
    const distance = Math.max(zoom.x, 100 - zoom.x, zoom.y, 100 - zoom.y) / 100;
    const bleed = scale < 1 ? Math.ceil(distance * (1 / scale - 1) * 1000) / 1000 : 0;
    return { scale, bleed, transformOrigin: `${zoom.x}% ${zoom.y}%` };
}
