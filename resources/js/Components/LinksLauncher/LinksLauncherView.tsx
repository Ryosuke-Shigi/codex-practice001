import { Link } from '@inertiajs/react';
import { RefreshCw } from 'lucide-react';
import {
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentType,
    type ReactNode,
    type CSSProperties,
} from 'react';

import { usePageTransition } from '@/Components/Common/PageTransition/PageTransition';
import usePrefersReducedMotion from '@/Hooks/usePrefersReducedMotion';
import useSwipeNavigation from '@/Hooks/useSwipeNavigation';

import LinkDescription from './LinkDescription';
import LinksLauncherBackground from './LinksLauncherBackground';
import LinksLauncherCarouselView from './LinksLauncherCarouselView';
import LinksLauncherSingleView from './LinksLauncherSingleView';
import type { FixedPresentationProps, LinksLauncherDirection, LinksLauncherPageProps } from './types';
import useLinksLauncherNavigation from './useLinksLauncherNavigation';

import './linksLauncher.css';

const presentations = [
    { id: 'carousel', View: LinksLauncherCarouselView, label: '3Dカルーセル' },
    { id: 'single', View: LinksLauncherSingleView, label: 'シングルビュー' },
] as const;

type PresentationId = typeof presentations[number]['id'];
const defaultPresentation: PresentationId = 'carousel';

type RotationIntent = {
    readonly launcherKey: string;
    readonly fromKey: string;
    readonly toKey: string;
    readonly direction: LinksLauncherDirection;
};

type Props = LinksLauncherPageProps & {
    /** 呼出側が固定する表示方式。選択・履歴・遷移は共通処理を使い、切替候補には含めない。 */
    readonly fixedView?: ComponentType<FixedPresentationProps>;
    /** 画像を使う場合も見出しの読み上げ名には一覧のタイトルを使う。 */
    readonly headingImage?: string;
    /** 現在の表示がカルーセルのときだけ重ねる装飾。リンクの件数や回転計算には含めない。 */
    readonly carouselDecoration?: ReactNode;
};

export default function LinksLauncherView(props: Props) {
    const { linksLauncher, fixedView: FixedView } = props;
    const launcherKey = linksLauncher.linksLauncherKey;
    const initialPresentation = presentations.find(({ id }) => id === linksLauncher.initialPresentation)?.id
        ?? defaultPresentation;
    const {
        canSwitch, goBack, goTop, isDeciding, isNavigating, next, openByKey, openSelected, previous, select, selectByKey, selected, selectedIndex, showHistoryBack,
    } = useLinksLauncherNavigation(props);
    const reducedMotion = usePrefersReducedMotion();
    const transition = usePageTransition();
    const navigationBlocked = isNavigating || transition.inProgress;
    const navigationBlockedRef = useRef(navigationBlocked);
    useLayoutEffect(() => {
        navigationBlockedRef.current = navigationBlocked;
    }, [navigationBlocked]);
    const selectionButton = useRef<HTMLButtonElement>(null);
    const rotationIntent = useRef<RotationIntent | null>(null);
    const modeStatusId = useId();
    const [presentation, setPresentation] = useState<{ launcherKey: string; id: PresentationId }>({
        launcherKey, id: initialPresentation,
    });
    const presentationId = presentation.launcherKey === launcherKey ? presentation.id : initialPresentation;
    if (presentation.launcherKey !== launcherKey) {
        // 一覧が変わった最初の描画から初期表示に戻し、履歴へは保存しません。
        setPresentation({ launcherKey, id: initialPresentation });
    }
    // 配列の並びは切替順だけを決め、初期表示と現在の方式はIDで識別します。
    const presentationIndex = presentations.findIndex(({ id }) => id === presentationId);
    const { View, label } = presentations[presentationIndex];
    const selectedKey = selected?.linkKey;
    const selectRelative = useCallback((direction: LinksLauncherDirection) => {
        const target = direction === -1 ? previous : next;
        if (selectedKey === undefined || target === null || navigationBlockedRef.current) {
            return;
        }

        rotationIntent.current = { launcherKey, fromKey: selectedKey, toKey: target.linkKey, direction };
        select(direction);
    }, [launcherKey, next, previous, select, selectedKey]);
    const selectPrevious = useCallback(() => selectRelative(-1), [selectRelative]);
    const selectNext = useCallback(() => selectRelative(1), [selectRelative]);
    const selectDirectly = useCallback((linkKey: string) => {
        if (navigationBlockedRef.current) return;
        rotationIntent.current = null;
        selectByKey(linkKey);
    }, [selectByKey]);
    const takeRotationDirection = useCallback((fromKey: string, toKey: string) => {
        const intent = rotationIntent.current;
        rotationIntent.current = null;

        return intent?.launcherKey === launcherKey && intent.fromKey === fromKey && intent.toKey === toKey
            ? intent.direction
            : null;
    }, [launcherKey]);

    useSwipeNavigation({
        onSwipeLeft: selectNext,
        onSwipeRight: selectPrevious,
        disabled: !!FixedView || !canSwitch || navigationBlocked,
    });

    useLayoutEffect(() => {
        if (!transition.inProgress && selectedKey !== undefined) {
            selectionButton.current?.focus({ preventScroll: true });
        }
    }, [launcherKey, selectedKey, transition.inProgress]);

    useEffect(() => {
        if (FixedView || !canSwitch || navigationBlocked) {
            return;
        }

        const onArrow = (event: KeyboardEvent) => {
            if (navigationBlockedRef.current || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey
                || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) {
                return;
            }

            if (event.target instanceof Element
                && event.target !== selectionButton.current
                && event.target.closest('a, button, input, textarea, select, [contenteditable="true"]') !== null) {
                return;
            }

            event.preventDefault();
            selectRelative(event.key === 'ArrowLeft' ? -1 : 1);
        };

        window.addEventListener('keydown', onArrow);
        return () => window.removeEventListener('keydown', onArrow);
    }, [FixedView, canSwitch, navigationBlocked, selectRelative]);

    const display = selected?.displayValues;
    const theme = {
        '--links-launcher-background': display?.backgroundColor,
        '--links-launcher-accent': display?.accentColor,
        '--links-launcher-text': display?.textColor,
    } as CSSProperties;

    return (
        <main className="links-launcher-page" style={theme}>
            {display && <LinksLauncherBackground display={display} reducedMotion={reducedMotion} />}

            <header
                className="links-launcher-header"
                onClickCapture={FixedView ? (event) => {
                    // 選択履歴のreplaceから紹介へのvisit完了まで、別の帰還操作を重ねない。
                    if (!isDeciding()) return;
                    event.preventDefault();
                    event.stopPropagation();
                } : undefined}
            >
                {linksLauncher.showTopLink !== false && (transition.shouldAnimate || transition.hasTargets ? (
                    <a
                        className="links-launcher-top"
                        href={props.navigation.topUrl}
                        onClick={(event) => {
                            if (event.defaultPrevented || event.button !== 0 || event.altKey
                                || event.ctrlKey || event.metaKey || event.shiftKey
                                || event.currentTarget.origin !== window.location.origin) return;
                            event.preventDefault();
                            goTop();
                        }}
                    >
                        TOPへ
                    </a>
                ) : (
                    <Link className="links-launcher-top" href={props.navigation.topUrl}>
                        TOPへ
                    </Link>
                ))}
                {!showHistoryBack && props.navigation.parentUrl && (
                    <Link className="links-launcher-back" href={props.navigation.parentUrl} replace>
                        戻る
                    </Link>
                )}
                {showHistoryBack && (
                    <button
                        className="links-launcher-back"
                        type="button"
                        onClick={goBack}
                    >
                        戻る
                    </button>
                )}
                {linksLauncher.title !== null && (
                    <h1>
                        {props.headingImage
                            ? <img src={props.headingImage} alt={linksLauncher.title} />
                            : linksLauncher.title}
                    </h1>
                )}
                {linksLauncher.description !== null && <p>{linksLauncher.description}</p>}
                {!FixedView && linksLauncher.showPresentationSwitch !== false && <button
                    className="links-launcher-mode"
                    type="button"
                    aria-label="表示方式を切り替える"
                    aria-describedby={modeStatusId}
                    onClick={() => {
                        rotationIntent.current = null;
                        const nextPresentation = presentations[(presentationIndex + 1) % presentations.length];
                        setPresentation({ launcherKey, id: nextPresentation.id });
                    }}
                >
                    <RefreshCw aria-hidden="true" size={22} />
                </button>}
                {!FixedView && <span className="sr-only" id={modeStatusId} role="status">{label}</span>}
            </header>

            {selected === null ? (
                <p className="links-launcher-empty">表示できるリンクはありません</p>
            ) : FixedView ? (
                <FixedView
                    links={props.linkList.links}
                    selected={selected}
                    selectionButton={selectionButton}
                    isNavigating={navigationBlocked}
                    openByKey={openByKey}
                />
            ) : (
                <>
                    <View
                        key={launcherKey}
                        links={props.linkList.links}
                        selected={selected}
                        selectedIndex={selectedIndex}
                        previous={previous}
                        next={next}
                        reducedMotion={reducedMotion}
                        isNavigating={navigationBlocked}
                        selectionButton={selectionButton}
                        selectPrevious={selectPrevious}
                        selectNext={selectNext}
                        selectByKey={selectDirectly}
                        openSelected={openSelected}
                        takeRotationDirection={takeRotationDirection}
                    />
                    {presentationId === 'carousel' && props.carouselDecoration}
                    <LinkDescription
                        key={selected.linkKey}
                        display={selected.displayValues}
                        reducedMotion={reducedMotion}
                    />
                    <p className="sr-only" aria-live="polite">
                        {selected.displayValues.title} を選択しています。
                    </p>
                </>
            )}
        </main>
    );
}
