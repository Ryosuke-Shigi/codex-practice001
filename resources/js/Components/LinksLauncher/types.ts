import type { RefObject } from 'react';

import type { TransitionEffect } from '@/Components/Common/PageTransition/visitEffect';

export type LinkButtonDisplay = {
    readonly shape: 'sphere' | 'square' | 'card' | 'none' | null;
    readonly content: 'icon' | 'text' | 'both' | null;
    readonly label: string;
};

export type LinkDisplayValues = {
    /** 未設定・効果のみ・旧履歴では従来の表示を使う。 */
    readonly button?: LinkButtonDisplay;
    readonly title: string;
    readonly description: string | null;
    readonly selectionDisplayType: 'image' | 'sphere';
    readonly selectionImageSource: string | null;
    readonly selectionImagePosterSource: string | null;
    readonly sphereColor: string | null;
    readonly sphereShadowColor: string | null;
    readonly iconImageSource: string | null;
    readonly lucideIconName: string | null;
    readonly backgroundColor: string;
    readonly backgroundImageSource: string | null;
    readonly backgroundImagePosterSource: string | null;
    readonly backgroundImageEntranceAnimationName: string | null;
    readonly backgroundEffectName: string | null;
    readonly accentColor: string;
    readonly textColor: string;
};

export type LinksLauncherLink = {
    readonly linkKey: string;
    readonly destinationUrl: string | null;
    readonly forwardEffect?: TransitionEffect;
    readonly returnEffect?: TransitionEffect;
    readonly displayValues: LinkDisplayValues;
};

export type LinksLauncherPageProps = {
    readonly navigation: { readonly topUrl: string; readonly topAliases?: readonly string[]; readonly parentUrl?: string | null };
    readonly linksLauncher: {
        readonly linksLauncherKey: string;
        /** 旧履歴には未収録。対応していない方式は表示時に既定値へ戻します。 */
        readonly showPresentationSwitch?: boolean;
        readonly showTopLink?: boolean;
        readonly initialPresentation?: string | null;
        readonly title: string | null;
        readonly description: string | null;
    };
    readonly selectedLinkKey: string | null;
    readonly linkList: { readonly links: readonly LinksLauncherLink[] };
};

export type LinksLauncherDirection = -1 | 1;

/** 利用側が専用表示を固定するときも、決定と選択の管理は共通ナビゲーションに委ねる。 */
export type FixedPresentationProps = {
    readonly links: readonly LinksLauncherLink[];
    readonly selected: LinksLauncherLink;
    readonly selectionButton: RefObject<HTMLButtonElement | null>;
    readonly isNavigating: boolean;
    readonly openByKey: (key: string) => void;
};

/** 描画方式間で共有する画面内の契約。InertiaのPage Propsには含めません。 */
export type LinksLauncherPresentationProps = {
    readonly links: readonly LinksLauncherLink[];
    readonly selected: LinksLauncherLink;
    readonly selectedIndex: number;
    readonly previous: LinksLauncherLink | null;
    readonly next: LinksLauncherLink | null;
    readonly reducedMotion: boolean;
    readonly isNavigating: boolean;
    readonly selectionButton: RefObject<HTMLButtonElement | null>;
    readonly selectPrevious: () => void;
    readonly selectNext: () => void;
    readonly selectByKey: (linkKey: string) => void;
    readonly openSelected: () => void;
    readonly takeRotationDirection: (fromKey: string, toKey: string) => LinksLauncherDirection | null;
};
