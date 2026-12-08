import type { Page, VisitOptions } from '@inertiajs/core';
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

import './pageTransition.css';

type Settings = {
    readonly enabled: true;
    readonly in_pattern: number;
    readonly out_pattern: number;
    readonly color: string;
    readonly image: string | null;
};

type Phase = 'in' | 'waiting' | 'out';
type Layer = { id: string; settings: Settings; phase: Phase };
type Visit = (href: string, options?: VisitOptions, release?: () => void) => boolean;
type Operation = {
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
    start: (settings: Settings, animate: boolean, ...args: Parameters<Visit>) => boolean;
    observe: (page: Page) => void;
    inProgress: boolean;
};

const Context = createContext<TransitionContext | null>(null);
const visitHeader = 'X-Page-Transition-Visit';
let visitSequence = 0;
const animationDuration = 240;
const animations: Readonly<Record<number, string>> = { 1: 'fade' };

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

export function usePageTransition() {
    const context = useContext(Context);
    const page = usePage();
    const reducedMotion = usePrefersReducedMotion();
    const settings = settingsFor(page);
    const enabled = settings !== null;
    const shouldAnimate = context !== null && enabled && !reducedMotion;

    const visit: Visit = (href, options, release) => {
        if (context === null || settings === null) {
            return visitNormally(href, options, release, context !== null);
        }
        return context.start(settings, shouldAnimate, href, options, release);
    };

    return { enabled, shouldAnimate, visit, inProgress: context?.inProgress ?? false };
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
        const timer = window.setTimeout(() => onAnimationComplete(layer), animationDuration + 80);
        return () => window.clearTimeout(timer);
    }, [layer, onAnimationComplete]);

    const pattern = layer.phase === 'out' ? layer.settings.out_pattern : layer.settings.in_pattern;
    // 未知のパターンIDは既定のfadeへ戻します。
    const animation = animations[pattern] ?? animations[1];

    return createPortal(
        <div
            aria-live="polite"
            role="status"
            className={`page-transition-layer page-transition-layer--${animation}-${layer.phase}`}
            data-page-transition-phase={layer.phase}
            style={{ backgroundColor: layer.settings.color, animationDuration: `${animationDuration}ms` }}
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
    const [layer, setLayer] = useState<Layer | null>(null);

    const release = useCallback((operation: Operation, restoreFocus = false) => {
        if (active.current !== operation) return;
        active.current = null;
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
        const operation = active.current;
        if (operation === null) return;
        if (page === operation.expectedPage) beginOut(operation);
        // 別の同期遷移・履歴操作は各通知で中断します。対象応答の成功前に
        // 背景更新が元画面へ届いても、保持中の設定・操作は更新しません。
        else if (operation.successPage !== null) interrupt(operation);
    }, [beginOut, interrupt]);

    const start = useCallback<TransitionContext['start']>((settings, animate, href, options = {}, done = () => undefined) => {
        if (active.current !== null) return false;
        const operation: Operation = {
            id: String(++visitSequence),
            href,
            options,
            release: done,
            sourcePage: committed.current,
            sourceFocus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
            settings,
            animate,
            dispatched: false,
            expectedPage: null,
            successPage: null,
            phase: animate ? 'in' : 'waiting',
        };
        active.current = operation;
        if (animate) showPhase(operation, 'in');
        else dispatch(operation);
        return true;
    }, [dispatch, showPhase]);

    const inProgress = layer !== null;
    const context = useMemo(() => ({ start, observe, inProgress }), [start, observe, inProgress]);

    const animationComplete = useCallback((painted: Layer) => {
        const operation = active.current;
        if (operation === null || operation.id !== painted.id || operation.phase !== painted.phase) return;
        if (painted.phase === 'in') showPhase(operation, 'waiting');
        else if (painted.phase === 'out') release(operation);
    }, [release, showPhase]);

    // 不透明なwaiting状態のDOM反映後に対象GETを送ります。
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
        const stopVisit = router.on('start', ({ detail: { visit } }) => {
            const operation = active.current;
            if (operation && !visit.async && !visit.prefetch && visit.headers[visitHeader] !== operation.id) {
                interrupt(operation);
            }
        });
        const onPopstate = () => {
            if (active.current) interrupt(active.current);
        };
        const onPageHide = () => {
            if (active.current) release(active.current);
        };
        window.addEventListener('popstate', onPopstate, true);
        window.addEventListener('pagehide', onPageHide);
        return () => {
            stopVisit();
            window.removeEventListener('popstate', onPopstate, true);
            window.removeEventListener('pagehide', onPageHide);
            const operation = active.current;
            if (operation) {
                active.current = null;
                if (operation.frame !== undefined) window.cancelAnimationFrame(operation.frame);
                operation.release();
            }
        };
    }, [interrupt, release]);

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
