import type { Page, PendingVisit, VisitOptions } from '@inertiajs/core';
import { router, usePage, type ResolvedComponent } from '@inertiajs/react';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

import usePrefersReducedMotion from '@/Hooks/usePrefersReducedMotion';

import { fade, slide, zoomFrame } from './pageEffects';
import { settingsForTarget, settingsForVisit, type Settings, type TransitionEffect, type TransitionTargets } from './visitEffect';

import './pageTransition.css';

type Phase = 'in' | 'waiting' | 'out';
type Layer = { id: string; settings: Settings; phase: Phase };
type Visit = (href: string, options?: VisitOptions, release?: () => void) => boolean;
type HistoryTarget = {
    matchesUrl: (href: string) => boolean;
    matchesPage: (page: Page) => boolean;
};

type Operation = {
    back?: HistoryTarget & { popped: boolean; timer?: number; pending?: Page };
    id: string;
    href: string;
    options: VisitOptions;
    release: () => void;
    sourcePage: Page | null;
    sourceFocus: HTMLElement | null;
    settings: Settings;
    animate: boolean;
    dispatched: boolean;
    expectedPage: Page | null;
    successPage: Page | null;
    phase: Phase;
    cancel?: () => void;
    frame?: number;
};

type TransitionContext = {
    start: (settings: Settings, href: string, options?: VisitOptions, release?: () => void, back?: HistoryTarget) => boolean;
    observe: (page: Page) => void;
    inProgress: boolean;
};

const Context = createContext<TransitionContext | null>(null);
const visitHeader = 'X-Page-Transition-Visit';
let visitSequence = 0;
const animations: Readonly<Record<number, string>> = { 1: fade.cover };

function settingsFor(page: Page): Settings | null {
    const value = page.props?.pageTransition;
    if (typeof value !== 'object' || value === null) return null;

    const settings = value as Partial<Settings>;
    if (settings.enabled !== true || typeof settings.color !== 'string'
        || typeof settings.in_pattern !== 'number' || typeof settings.out_pattern !== 'number') {
        return null;
    }

    return {
        enabled: true,
        in_pattern: settings.in_pattern,
        out_pattern: settings.out_pattern,
        color: settings.color,
        image: typeof settings.image === 'string' ? settings.image : null,
    };
}

function isSameUrl(source: string, target: string | URL): boolean {
    const sourceUrl = new URL(source, window.location.origin);
    const targetUrl = new URL(target, window.location.origin);
    sourceUrl.hash = '';
    targetUrl.hash = '';
    return sourceUrl.href === targetUrl.href;
}

/** 背景更新と別画面への遷移を区別します。対象visitの成功判定はPage参照の一致で行います。 */
function isSameScreen(source: Page | null, page: Page): boolean {
    return source !== null && source.component === page.component && isSameUrl(source.url, page.url);
}

function isCompetingForegroundVisit(visit: PendingVisit, operation: Operation | null, page: Page | null): boolean {
    if (visit.async || visit.prefetch || (operation && visit.headers[visitHeader] === operation.id)) return false;

    const partial = visit.method === 'get' && (visit.only.length > 0 || visit.except.length > 0 || visit.reset.length > 0);
    return !partial || page === null || !isSameUrl(page.url, visit.url);
}

/** 共通Provider外の画面でも通常のInertia遷移を利用できます。 */
function visitNormally(
    href: string,
    options: VisitOptions = {},
    release?: () => void,
    confirmStart = false,
): boolean {
    let finished = false;
    let started = false;
    const done = () => {
        if (finished) return;
        finished = true;
        release?.();
    };
    // ロックを持つ通常遷移も一意ヘッダでprefetch再利用を避け、開始拒否を識別します。
    const checkStart = confirmStart && release !== undefined;
    try {
        router.visit(href, {
            ...options,
            ...(checkStart ? { headers: { ...options.headers, [visitHeader]: String(++visitSequence) } } : {}),
            onStart: (visit) => {
                started = true;
                if (!finished) options.onStart?.(visit);
            },
            onCancel: () => {
                try { options.onCancel?.(); }
                finally { done(); }
            },
            onFinish: (visit) => {
                try { options.onFinish?.(visit); }
                finally { done(); }
            },
        });
        if (checkStart && !started) done();
    } catch (error) {
        done();
        throw error;
    }
    return true;
}

export function usePageTransition(effect?: TransitionEffect) {
    const context = useContext(Context);
    const page = usePage();
    const reducedMotion = usePrefersReducedMotion();
    const settings = settingsFor(page);
    const targets = page.props?.transitionTargets as TransitionTargets | undefined;
    const enabled = settings !== null;
    const shouldAnimate = context !== null && enabled && !reducedMotion;

    const visit: Visit = (href, options, release) => {
        const visitSettings = settingsForTarget(settingsForVisit(settings, effect), targets, href, window.location.origin);
        if (context === null || visitSettings === null || reducedMotion) {
            return visitNormally(href, options, release, context !== null);
        }
        return context.start(visitSettings, href, options, release);
    };

    const back = (target?: HistoryTarget & { color: string }, sourceUrl?: string) => {
        if (context?.inProgress) return;
        // 到着印と画面の復路設定が揃ったときだけ、実際の履歴移動を覆う。URLを新規訪問しない。
        if (context && !reducedMotion && targets && sourceUrl) {
            const reverse = settingsForTarget(settings, targets, sourceUrl, window.location.origin);
            if (reverse?.reverse) {
                const matchesUrl = (url: string) => isSameUrl(sourceUrl, url);
                context.start(reverse, window.location.href, undefined, undefined, {
                    matchesUrl, matchesPage: (restored) => matchesUrl(restored.url),
                });
                return;
            }
        }
        if (!target || !context || reducedMotion) {
            window.history.back();
            return;
        }
        const fade: Settings = { enabled: true, color: target.color, image: null, in_pattern: 1, out_pattern: 1 };
        context.start(fade, window.location.href, undefined, undefined, target);
    };

    return { enabled, shouldAnimate, visit, back, hasTargets: !!targets, color: settings?.color, inProgress: context?.inProgress ?? false };
}

/** 到着先の既存focus処理は、画面を操作できるようになってから再開します。 */
export function usePageTransitionInProgress() {
    return useContext(Context)?.inProgress ?? false;
}

function CommitObserver() {
    const observe = useContext(Context)?.observe;
    const page = usePage();
    useLayoutEffect(() => {
        observe?.(page);
    }, [observe, page]);
    return null;
}

// Inertiaが比較するComponent参照とlayoutによる描画順を維持します。
const observedComponents = new WeakMap<ResolvedComponent, ResolvedComponent>();

export function withPageTransitionCommitObserver(Component: ResolvedComponent): ResolvedComponent {
    const existing = observedComponents.get(Component);
    if (existing) return existing;

    const Observed: ResolvedComponent = (props) => <>
        <Component {...props} />
        <CommitObserver />
    </>;
    Observed.layout = Component.layout;
    observedComponents.set(Component, Observed);
    return Observed;
}

function TransitionLayer({
    layer,
    root,
    onAnimationComplete,
}: {
    layer: Layer;
    root: HTMLElement | null;
    onAnimationComplete: (layer: Layer) => void;
}) {
    const [imageLoaded, setImageLoaded] = useState(false);
    const { zoom } = layer.settings;
    const effect = layer.settings.slide ? slide : fade;
    const duration = layer.settings.duration ?? (zoom ? 360 : effect.duration);
    const departing = layer.phase === 'in';
    const frame = useMemo(() => zoom && layer.phase !== 'waiting' ? zoomFrame(zoom, departing) : null,
        [zoom, departing, layer.phase]);

    // 遮蔽と実画面は同じ時間で動かす。余白は背景の描画だけに利用する。
    useLayoutEffect(() => {
        if (!frame || !root?.animate) return;
        const { scale, transformOrigin, bleed } = frame;
        const property = '--page-zoom-bleed';
        const previous = root.style.getPropertyValue(property);
        if (bleed) root.style.setProperty(property, String(bleed));
        const still = { transform: 'scale(1)', transformOrigin };
        const moving = { transform: `scale(${scale})`, transformOrigin };
        const animation = root.animate(departing ? [still, moving] : [moving, still], {
            duration, easing: departing ? 'ease-in' : 'ease-out', fill: 'both',
        });
        return () => {
            animation.cancel();
            if (bleed) root.style.setProperty(property, previous);
        };
    }, [departing, duration, frame, root]);

    useLayoutEffect(() => {
        if (!root) return;
        const wasInert = root.inert;
        const wasBusy = root.getAttribute('aria-busy');
        const active = document.activeElement;
        if (active instanceof HTMLElement && root.contains(active)) active.blur();
        root.inert = true;
        root.setAttribute('aria-busy', 'true');
        return () => {
            root.inert = wasInert;
            if (wasBusy === null) root.removeAttribute('aria-busy');
            else root.setAttribute('aria-busy', wasBusy);
        };
    }, [root]);

    useEffect(() => {
        if (layer.phase === 'waiting') return;
        // CSS animationの完了通知が無い場合も、同じ操作・状態の完了だけを処理します。
        const timer = window.setTimeout(() => onAnimationComplete(layer), duration + 80);
        return () => window.clearTimeout(timer);
    }, [duration, layer, onAnimationComplete]);

    const pattern = layer.phase === 'out' ? layer.settings.out_pattern : layer.settings.in_pattern;
    // 未知のパターンIDは既定のfadeへ戻します。
    const animation = layer.settings.slide ? slide.cover : animations[pattern] ?? fade.cover;

    return createPortal(
        <div
            aria-live="polite"
            role="status"
            className={`page-transition-layer page-transition-layer--${animation}-${layer.phase}`}
            data-page-transition-phase={layer.phase}
            data-page-transition-reverse={layer.settings.reverse}
            data-page-transition-bleed={frame?.bleed || undefined}
            data-page-transition-arrival={!departing && frame?.bleed && !zoom?.reverse ? 'expand' : undefined}
            data-page-transition-zoom={zoom ? (zoom.reverse ? 'back' : 'forward') : undefined}
            style={{ backgroundColor: layer.settings.color, animationDuration: `${duration}ms` }}
            onAnimationEnd={(event) => {
                if (event.target === event.currentTarget && layer.phase !== 'waiting') {
                    onAnimationComplete(layer);
                }
            }}

        >
            {layer.settings.image !== null && (
                <img
                    alt=""
                    aria-hidden="true"
                    className="page-transition-layer__image"
                    style={{ visibility: imageLoaded ? 'visible' : 'hidden' }}
                    src={layer.settings.image}
                    onLoad={() => setImageLoaded(true)}
                    onError={() => setImageLoaded(false)}
                />
            )}
            <span className="sr-only">画面を切り替えています</span>
        </div>,
        document.body,
    );
}

export function PageTransitionProvider({ children, root }: { children: ReactNode; root?: HTMLElement }) {
    const appRoot = root ?? document.getElementById('app');
    const reducedMotion = usePrefersReducedMotion();
    const active = useRef<Operation | null>(null);
    const committed = useRef<Page | null>(null);
    const arrivalFocusPage = useRef<Page | null>(null);
    const [layer, setLayer] = useState<Layer | null>(null);

    const release = useCallback((operation: Operation, restoreFocus = false) => {
        if (active.current !== operation) return;
        active.current = null;
        if (operation.back?.timer !== undefined) window.clearTimeout(operation.back.timer);
        if (operation.frame !== undefined) window.cancelAnimationFrame(operation.frame);
        setLayer(null);
        operation.release();
        if (restoreFocus && operation.sourceFocus) {
            window.requestAnimationFrame(() => {
                if (active.current === null && committed.current === operation.sourcePage
                    && operation.sourceFocus?.isConnected) {
                    operation.sourceFocus.focus({ preventScroll: true });
                }
            });
        }
    }, []);

    const interrupt = useCallback((operation: Operation, restoreFocus = false) => {
        const cancel = operation.cancel;
        release(operation, restoreFocus);
        cancel?.();
    }, [release]);

    const showPhase = useCallback((operation: Operation, phase: Phase) => {
        operation.phase = phase;
        if (operation.animate) setLayer({ id: operation.id, settings: operation.settings, phase });
    }, []);

    const beginOut = useCallback((operation: Operation) => {
        if (active.current !== operation || !operation.animate || operation.frame !== undefined
            || operation.phase !== 'waiting' || operation.expectedPage === null
            || operation.expectedPage !== operation.successPage || operation.expectedPage !== committed.current) {
            return;
        }

        // Commit済みのDOMを覆ったまま、一度以上の描画機会を挟みます。
        operation.frame = window.requestAnimationFrame(() => {
            operation.frame = window.requestAnimationFrame(() => {
                operation.frame = undefined;
                if (active.current !== operation || !operation.animate) return;
                if (operation.expectedPage === committed.current
                    && operation.expectedPage === operation.successPage) {
                    showPhase(operation, 'out');
                } else {
                    release(operation);
                }
            });
        });
    }, [release, showPhase]);

    const dispatch = useCallback((operation: Operation) => {
        if (active.current !== operation || operation.dispatched) return;
        operation.dispatched = true;
        if (operation.back) {
            // backには完了通知がない。履歴が移動しない場合も再試行せず操作を返す。
            operation.back.timer = window.setTimeout(() => release(operation, true), 3000);
            try {
                window.history.back();
            } catch {
                release(operation, true);
            }
            return;
        }
        const options = operation.options;
        let started = false;
        try {
            router.visit(operation.href, {
                ...options,
                headers: { ...options.headers, [visitHeader]: operation.id },
                onCancelToken: (cancel) => {
                    operation.cancel = cancel.cancel;
                    options.onCancelToken?.(cancel);
                },
                onStart: (visit) => {
                    started = true;
                    if (active.current === operation) options.onStart?.(visit);
                },
                onBeforeUpdate: (page) => {
                    if (active.current === operation) operation.expectedPage = page;
                    options.onBeforeUpdate?.(page);
                },
                onSuccess: (page) => {
                    if (active.current === operation) {
                        operation.successPage = page;
                        beginOut(operation);
                    }
                    return options.onSuccess?.(page);
                },
                onError: (errors) => {
                    release(operation, true);
                    return options.onError?.(errors);
                },
                onCancel: () => {
                    release(operation, true);
                    options.onCancel?.();
                },
                onFinish: (visit) => {
                    options.onFinish?.(visit);
                    if (active.current === operation && (!operation.animate || operation.expectedPage === null
                        || operation.successPage !== operation.expectedPage || committed.current !== operation.expectedPage)) {
                        release(operation, operation.successPage === null);
                    }
                },
            });
        } catch (error) {
            release(operation, true);
            throw error;
        }
        // Inertia 2.3.21では、一意ヘッダ付きの新規要求はonStartが同期的に走ります。
        // onBeforeやglobal beforeで拒否された場合、完了通知が来ないためここで解放します。
        if (!started) release(operation, true);
    }, [beginOut, release]);

    const observe = useCallback((page: Page) => {
        committed.current = page;
        if (arrivalFocusPage.current !== page) arrivalFocusPage.current = null;
        const operation = active.current;
        if (operation === null) return;
        if (operation.back) {
            if (!operation.back.popped && isSameScreen(operation.sourcePage, page)) {
                // 背景更新では戻る操作を失わず、取消時の復帰対象だけを更新する。
                operation.sourcePage = page;
                return;
            }
            // ChromeではInertiaによる復元先のcommitが、こちらのpopstate通知に先行し得る。
            // 対応する履歴移動を受け取るまで、照合済みのPageだけを保留する。
            if (operation.settings.reverse && operation.dispatched && !operation.back.popped
                && operation.back.matchesPage(page) && operation.back.matchesUrl(window.location.href)) {
                operation.back.pending = page;
                return;
            }
            if (!operation.back.popped || !operation.back.matchesPage(page)) {
                interrupt(operation);
                return;
            }
            // 履歴復元ではvisitのsuccessは発生しない。対応するpopstateとcommitで確定する。
            window.clearTimeout(operation.back.timer);
            operation.expectedPage = page;
            operation.successPage = page;
            if (!operation.animate) release(operation);
            else beginOut(operation);
            return;
        }
        if (page === operation.expectedPage) {
            beginOut(operation);
        } else if (operation.successPage !== null || !isSameScreen(operation.sourcePage, page)) {
            // Prefetch再利用ではstart通知が来ないため、別画面のcommitでも予約を破棄します。
            interrupt(operation);
        } else {
            // 同一画面の背景更新後も失敗時のfocus復帰を可能にします。遷移設定は保持します。
            operation.sourcePage = page;
        }
    }, [beginOut, interrupt]);

    const start = useCallback<TransitionContext['start']>((settings, href, options = {}, done = () => undefined, back) => {
        if (active.current !== null) return false;
        arrivalFocusPage.current = null;
        const operation: Operation = {
            id: String(++visitSequence),
            back: back && { ...back, popped: false },
            href,
            options,
            release: done,
            sourcePage: committed.current,
            sourceFocus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
            settings,
            animate: true,
            dispatched: false,
            expectedPage: null,
            successPage: null,
            phase: 'in',
        };
        active.current = operation;
        showPhase(operation, 'in');
        return true;
    }, [showPhase]);

    const inProgress = layer !== null;
    const context = useMemo(() => ({ start, observe, inProgress }), [start, observe, inProgress]);

    const animationComplete = useCallback((painted: Layer) => {
        const operation = active.current;
        if (operation === null || operation.id !== painted.id || operation.phase !== painted.phase) return;
        if (painted.phase === 'in') {
            showPhase(operation, 'waiting');
        } else if (painted.phase === 'out') {
            if (operation.expectedPage !== null && operation.expectedPage === operation.successPage
                && operation.expectedPage === committed.current) {
                arrivalFocusPage.current = operation.expectedPage;
            }
            release(operation);
        }
    }, [release, showPhase]);

    // 正常なOUT完了時だけ到着先が指定したfocus先へ移動します。レイヤー解除の
    // DOM反映後に一度処理し、別visitや通常の直開き・履歴復元へ持ち越しません。
    useLayoutEffect(() => {
        if (layer !== null) return;
        const page = arrivalFocusPage.current;
        arrivalFocusPage.current = null;
        if (page !== null && page === committed.current && active.current === null) {
            appRoot?.querySelector<HTMLElement>('[data-page-transition-arrival-focus]')
                ?.focus({ preventScroll: true });
        }
    }, [appRoot, layer]);

    // 不透明なwaiting状態のDOM反映後にGETまたは履歴移動を一度だけ実行します。
    useLayoutEffect(() => {
        const operation = active.current;
        if (operation !== null && layer?.id === operation.id && layer.phase === 'waiting') {
            dispatch(operation);
        }
    }, [dispatch, layer]);

    useLayoutEffect(() => {
        const operation = active.current;
        if (!reducedMotion || operation === null || !operation.animate) return;
        operation.animate = false;
        if (operation.frame !== undefined) window.cancelAnimationFrame(operation.frame);
        operation.frame = undefined;
        setLayer(null);
        if (!operation.dispatched) dispatch(operation);
        else if (operation.successPage !== null) release(operation);
    }, [dispatch, reducedMotion, release]);

    useEffect(() => {
        const stopBeforeVisit = router.on('before', (event) => {
            const { visit } = event.detail;
            const operation = active.current;
            const focusPage = arrivalFocusPage.current;
            if (operation === null && focusPage === null) return;
            if (!isCompetingForegroundVisit(visit, operation, operation?.sourcePage ?? committed.current)) return;

            // Inertia 2.3.21はキャッシュ済み応答を採用するvisitでstart通知を発行しません。
            // beforeの全listenerが返った後に拒否の有無を確定し、捕捉した予約だけを中断します。
            queueMicrotask(() => {
                if (event.defaultPrevented) return;
                if (arrivalFocusPage.current === focusPage) arrivalFocusPage.current = null;
                if (operation !== null && active.current === operation) interrupt(operation);
            });
        });
        const stopVisit = router.on('start', ({ detail: { visit } }) => {
            const operation = active.current;
            if (!isCompetingForegroundVisit(visit, operation, operation?.sourcePage ?? committed.current)) return;
            arrivalFocusPage.current = null;
            if (operation) interrupt(operation);
        });
        const onPopstate = () => {
            arrivalFocusPage.current = null;
            const operation = active.current;
            if (operation?.back && operation.dispatched && !operation.back.popped
                && operation.back.matchesUrl(window.location.href)) {
                operation.back.popped = true;
                const pending = operation.back.pending;
                if (pending && pending === committed.current) observe(pending);
                return;
            }
            if (operation) interrupt(operation);
        };
        const onPageHide = () => {
            arrivalFocusPage.current = null;
            if (active.current) release(active.current);
        };
        window.addEventListener('popstate', onPopstate, true);
        window.addEventListener('pagehide', onPageHide);
        return () => {
            stopBeforeVisit();
            stopVisit();
            window.removeEventListener('popstate', onPopstate, true);
            window.removeEventListener('pagehide', onPageHide);
            const operation = active.current;
            if (operation) {
                active.current = null;
                if (operation.back?.timer !== undefined) window.clearTimeout(operation.back.timer);
                if (operation.frame !== undefined) window.cancelAnimationFrame(operation.frame);
                operation.release();
            }
        };
    }, [interrupt, observe, release]);

    return (
        <Context.Provider value={context}>
            {children}
            {layer && <TransitionLayer
                key={layer.id}
                layer={layer}
                root={appRoot}
                onAnimationComplete={animationComplete}
            />}
        </Context.Provider>
    );
}
