import type { MimamoriInariCategory } from '../../Pages/MimamoriInari/types';

export type CategorySelection = 'all' | MimamoriInariCategory;

export const categoryLabels = {
    all: 'すべて',
    celebration: 'お祝い',
    procedure: '手続き',
    health_check: '健診',
    vaccination: '予防接種',
    preparation: '生活準備',
} satisfies Record<CategorySelection, string>;

const categories = ['all', 'celebration', 'procedure', 'health_check', 'vaccination', 'preparation'] as const;

export default function CategoryFilter({ selected, onSelect }: {
    readonly selected: CategorySelection;
    readonly onSelect: (category: CategorySelection) => void;
}) {
    return (
        <div className="inari-category-filter" role="group" aria-label="カテゴリー">
            {categories.map((category) => (
                <button
                    key={category}
                    type="button"
                    className="inari-category-button"
                    data-category={category}
                    aria-pressed={category === selected}
                    aria-controls="inari-card-results"
                    onClick={() => onSelect(category)}
                >
                    {categoryLabels[category]}
                </button>
            ))}
        </div>
    );
}
