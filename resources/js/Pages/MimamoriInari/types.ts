/** EventTypeの公開値に対応する行事キー。 */
export type MimamoriInariEventKey =
    | 'oshichiya'
    | 'omiyamairi'
    | 'okuizome'
    | 'half_birthday'
    | 'first_birthday'
    | 'birthday'
    | 'new_year'
    | 'setsubun'
    | 'hinamatsuri'
    | 'childrens_day'
    | 'tanabata'
    | 'tsukimi'
    | 'halloween'
    | 'shichigosan'
    | 'christmas';

export type MimamoriInariUnavailableReason =
    | 'date_unavailable'
    | 'ambiguous_date'
    | 'unsupported_year'
    | 'invalid_response';

export type MimamoriInariEvent = {
    readonly id: string;
    readonly eventKey: MimamoriInariEventKey;
    readonly baseName: string;
    readonly displayName: string;
    /** YYYY-MM-DD */
    readonly date: string;
    readonly daysUntil: number;
    readonly isToday: boolean;
    readonly occurrence: number | null;
    readonly imageKey: MimamoriInariEventKey;
};

export type MimamoriInariUnavailableEvent = {
    readonly eventKey: MimamoriInariEventKey;
    readonly displayName: string;
    readonly year: number;
    readonly reason: MimamoriInariUnavailableReason;
};

/** 入力ページの機能固有props。共通Inertia propsは既存のPagePropsが扱う。 */
export type MimamoriInariIndexProps = {
    /** YYYY-MM-DD */
    readonly asOfDate: string;
    readonly maxAgeYears: number;
};

/** 結果ページの機能固有props。共通Inertia propsは既存のPagePropsが扱う。 */
export type MimamoriInariResultProps = {
    /** YYYY-MM-DD */
    readonly asOfDate: string;
    readonly currentAge: {
        readonly years: number;
        readonly months: number;
    };
    readonly events: readonly MimamoriInariEvent[];
    readonly unavailableEvents: readonly MimamoriInariUnavailableEvent[];
};
