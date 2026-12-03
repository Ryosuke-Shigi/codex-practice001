type CalendarDate = {
    readonly year: number;
    readonly month: number;
    readonly day: number;
};

export type BirthDateSelection = Partial<CalendarDate>;

type BirthDateRange = {
    readonly earliest: CalendarDate;
    readonly latest: CalendarDate;
};

type Bounds = readonly [first: number, last: number];

function daysInMonth(year: number, month: number): number {
    if (month === 2) {
        return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
    }
    return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

export function birthDateRange(asOfDate: string, maxAgeYears: number): BirthDateRange {
    const [year, month, day] = asOfDate.split('-').map(Number);
    const latest = { year, month, day };
    const cutoffYear = year - maxAgeYears;
    if (cutoffYear < 1) {
        return { earliest: { year: 1, month: 1, day: 1 }, latest };
    }

    const cutoffMonthDays = daysInMonth(cutoffYear, month);
    // addYearsNoOverflow maps every extra source day to the target month's last day.
    const lastExcludedDay = day === daysInMonth(year, month) ? cutoffMonthDays : day;
    if (lastExcludedDay < cutoffMonthDays) {
        return { earliest: { year: cutoffYear, month, day: lastExcludedDay + 1 }, latest };
    }

    const earliest = month === 12
        ? { year: cutoffYear + 1, month: 1, day: 1 }
        : { year: cutoffYear, month: month + 1, day: 1 };
    return { earliest, latest };
}

function monthBounds({ earliest, latest }: BirthDateRange, year: number | undefined): Bounds | undefined {
    if (year === undefined || year < earliest.year || year > latest.year) {
        return undefined;
    }
    return [year === earliest.year ? earliest.month : 1, year === latest.year ? latest.month : 12];
}

function dayBounds({ earliest, latest }: BirthDateRange, year: number, month: number): Bounds {
    return [
        year === earliest.year && month === earliest.month ? earliest.day : 1,
        year === latest.year && month === latest.month ? latest.day : daysInMonth(year, month),
    ];
}

function numbersIn(bounds: Bounds | undefined): number[] {
    if (!bounds) {
        return [];
    }
    const [first, last] = bounds;
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

export function birthDateOptions(range: BirthDateRange, { year, month }: BirthDateSelection) {
    return {
        year: numbersIn([range.earliest.year, range.latest.year]),
        month: numbersIn(monthBounds(range, year)),
        day: year === undefined || month === undefined ? [] : numbersIn(dayBounds(range, year, month)),
    };
}

function clamp(value: number, [first, last]: Bounds): number {
    return Math.min(Math.max(value, first), last);
}

export function clampBirthDate(range: BirthDateRange, { year, month, day }: BirthDateSelection): BirthDateSelection {
    const months = monthBounds(range, year);
    if (year === undefined || !months) {
        return {};
    }
    if (month === undefined) {
        return { year };
    }
    const nextMonth = clamp(month, months);
    return { year, month: nextMonth, day: day === undefined ? undefined : clamp(day, dayBounds(range, year, nextMonth)) };
}

export function canonicalBirthDate(range: BirthDateRange, fields: readonly [unknown, unknown, unknown]): string | undefined {
    if (!fields.every((field) => typeof field === 'string' && /^\d+$/u.test(field))) {
        return undefined;
    }
    const [year, month, day] = fields.map(Number);
    const clamped = clampBirthDate(range, { year, month, day });
    if (clamped.year !== year || clamped.month !== month || clamped.day !== day) {
        return undefined;
    }
    return [String(year).padStart(4, '0'), String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}
