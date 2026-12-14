export type Settings = {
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
