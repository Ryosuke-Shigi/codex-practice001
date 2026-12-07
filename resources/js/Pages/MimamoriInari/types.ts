/** EventTypeの公開値に対応するお祝いの行事キー。 */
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

export type MimamoriInariSupportEventKey =
    | 'birth_registration'
    | 'health_insurance'
    | 'child_allowance'
    | 'child_medical_subsidy'
    | 'baby_visit'
    | 'health_check_1m'
    | 'health_check_3_6m'
    | 'health_check_9_11m'
    | 'health_check_18m'
    | 'health_check_3y'
    | 'health_check_5y'
    | 'vaccination_first'
    | 'vaccination_bcg'
    | 'vaccination_mr1'
    | 'vaccination_varicella'
    | 'vaccination_japanese_encephalitis'
    | 'vaccination_mr2'
    | 'preparation_weaning'
    | 'preparation_toothbrushing'
    | 'preparation_nursery'
    | 'preparation_kindergarten'
    | 'preparation_elementary_school'
    | 'preparation_schoolbag';

/** 複数の支援イベントで共有できる、ArtworkKeyの公開値。 */
export type MimamoriInariArtworkKey =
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
    | 'christmas'
    | 'procedure'
    | 'health_check'
    | 'vaccination'
    | 'weaning'
    | 'toothbrushing'
    | 'nursery'
    | 'kindergarten'
    | 'elementary_school'
    | 'schoolbag';

export type MimamoriInariSupportCategory = 'procedure' | 'health_check' | 'vaccination' | 'preparation';
export type MimamoriInariCategory = 'celebration' | MimamoriInariSupportCategory;
export type MimamoriInariUnavailableReason =
    | 'date_unavailable'
    | 'ambiguous_date'
    | 'unsupported_year'
    | 'invalid_response';

type CardFields = {
    readonly id: string;
    readonly baseName: string;
    readonly displayName: string;
    readonly imageKey: MimamoriInariArtworkKey;
};

export type MimamoriInariEvent = CardFields & {
    readonly eventKey: MimamoriInariEventKey;
    readonly category: 'celebration';
    /** YYYY-MM-DD */
    readonly date: string;
    readonly daysUntil: number;
    readonly isToday: boolean;
    readonly occurrence: number | null;
};

export type MimamoriInariSupportEvent = CardFields & {
    readonly eventKey: MimamoriInariSupportEventKey;
    readonly category: MimamoriInariSupportCategory;
    readonly dateKind: 'reference_date' | 'reference_period' | 'deadline' | 'guidance_only';
    readonly referenceDate: string | null;
    readonly periodStart: string | null;
    readonly periodEnd: string | null;
    readonly deadlineDate: string | null;
    readonly daysUntil: number | null;
    readonly status: 'upcoming' | 'in_period' | 'needs_confirmation';
    readonly guidance: string;
    readonly officialUrl: string;
};

export type MimamoriInariCard = MimamoriInariEvent | MimamoriInariSupportEvent;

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
    readonly events: readonly MimamoriInariCard[];
    readonly unavailableEvents: readonly MimamoriInariUnavailableEvent[];
};
