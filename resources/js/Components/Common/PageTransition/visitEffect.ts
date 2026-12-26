type Zoom = {
    readonly effect: 'zoom-fade';
    readonly x: number;
    readonly y: number;
    readonly scale: number;
    readonly reverse?: boolean;
    readonly arrival?: 'expand';
};

export type TransitionTargets = Readonly<Record<string, Zoom>>;

export type Settings = {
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
    const zoom = url.origin === origin ? targets[url.pathname] : undefined;
    if (zoom?.effect !== 'zoom-fade' || !(zoom.scale > 1 && zoom.scale <= 2)
        || !(zoom.x >= 0 && zoom.x <= 100 && zoom.y >= 0 && zoom.y <= 100)) return null;
    return { ...settings, zoom };
}
