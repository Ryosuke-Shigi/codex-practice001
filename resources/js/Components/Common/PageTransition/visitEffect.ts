import type { PageEffect, Zoom } from './pageEffects';

export type TransitionTargets = Readonly<Record<string, PageEffect>>;

export type Settings = {
    readonly slide?: true;
    readonly reverse?: true;
    readonly duration?: number;
    readonly zoom?: Zoom;
    readonly enabled: true;
    readonly in_pattern: number;
    readonly out_pattern: number;
    readonly color: string;
    readonly image: string | null;
};

export type TransitionEffect = 'fade';

/** 入口の有効設定を維持し、この訪問のIN・OUTだけを選ぶ。 */
export function settingsForVisit(settings: Settings | null, effect?: string): Settings | null {
    if (settings === null || effect !== 'fade') return settings;
    return { ...settings, in_pattern: 1, out_pattern: 1 };
}

/** 対象表がある場合だけ、同一オリジンの指定経路に演出を絞る。選択クエリは経路を変えない。 */
export function settingsForTarget(
    settings: Settings | null,
    targets: TransitionTargets | undefined,
    href: string,
    origin: string,
): Settings | null {
    if (!settings || !targets) return settings;
    const url = new URL(href, origin);
    const target = url.origin === origin ? targets[url.pathname] : undefined;
    if (!target) return null;
    const { duration, reverse } = target;
    if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0 || duration > 10000)) return null;
    if (reverse !== undefined && typeof reverse !== 'boolean') return null;
    const options = { ...(duration !== undefined && { duration }), ...(reverse && { reverse: true as const }) };
    if (target.effect === 'fade') return settingsForVisit({ ...settings, ...options }, target.effect);
    if (target.effect === 'slide') return { ...settings, ...options, slide: true };
    if (target.effect !== 'zoom-fade' && target.effect !== 'pickup-zoom-in' && target.effect !== 'pickup-zoom-out') return null;
    if (![target.x, target.y, target.scale].every(Number.isFinite)
        || target.scale <= 1 || target.scale > 2 || target.x < 0 || target.x > 100 || target.y < 0 || target.y > 100
        || (target.arrival !== undefined && target.arrival !== 'expand')) return null;
    return { ...settings, ...options, zoom: target };
}
