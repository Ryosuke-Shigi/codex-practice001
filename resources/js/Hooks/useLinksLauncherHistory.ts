import type { Page, PageProps, PendingVisit } from '@inertiajs/core';
import { router, usePage } from '@inertiajs/react';
import { useEffect, useSyncExternalStore } from 'react';

const historyKey = 'LinksLauncher:arrival';
const legacyHistoryKey = 'LinksLanchar:arrival';
const historyChangedEvent = 'links-launcher:history-changed';
const launcherRoute = /^\/(?:portfolio\/links-(?:lanchar|launcher)|links-(?:lanchars|launchers)\/[\da-fA-F]{8}-[\da-fA-F]{4}-[\da-fA-F]{4}-[\da-fA-F]{4}-[\da-fA-F]{12})(?=[?#]|$)/;

type LauncherOrigin = {
    readonly sourceLauncherKey: string;
    readonly sourceLinkKey: string;
    readonly returnEffectId: 'fade' | null;
    readonly returnColor?: string;
};

type Arrival = {
    readonly origin?: LauncherOrigin;
    readonly url: string;
    readonly sourceUrl?: string;
};

// remember直後はReactのPageに書き込みが反映されていない。復元値とpropsの両方で同じ書き込みを確認する。
let lastWrite: { props: Page['props']; arrival: Arrival } | undefined;

function localPath(href: string): string | null {
    const origin = window.location.origin;
    const path = href.startsWith(origin + '/') ? href.slice(origin.length) : href;

    return path.startsWith('/') && !path.startsWith('//') && !path.includes('\\') ? path : null;
}

/** 旧一覧の2経路だけ綴りを変え、履歴比較用のUUID・query・hashはそのまま残す。 */
export function canonicalLauncherHistoryUrl(href: string): string | null {
    const path = localPath(href);
    if (path === null || !launcherRoute.test(path)) {
        return null;
    }

    return path.replace(launcherRoute, (route) => route.replace('lanchar', 'launcher'));
}

const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

function validOrigin(value: unknown, sourceUrl: string | undefined, url: string): value is LauncherOrigin {
    if (!sourceUrl || !canonicalLauncherHistoryUrl(url) || typeof value !== 'object' || value === null) return false;
    const source = canonicalLauncherHistoryUrl(sourceUrl)?.split(/[?#]/, 1)[0];
    const origin = value as Partial<LauncherOrigin>;
    return !!source
        && typeof origin.sourceLauncherKey === 'string' && uuid.test(origin.sourceLauncherKey)
        && typeof origin.sourceLinkKey === 'string' && uuid.test(origin.sourceLinkKey)
        && (source === '/portfolio/links-launcher' || source.toLowerCase() === '/links-launchers/' + origin.sourceLauncherKey.toLowerCase())
        && (origin.returnColor === undefined || (typeof origin.returnColor === 'string' && /^#[\da-f]{6}$/i.test(origin.returnColor)))
        && (origin.returnEffectId === null || origin.returnEffectId === 'fade');
}

// 同じURLへの別の操作とは共有しない。応答Pageの参照は履歴へ保存しない。
const visitOrigins = new WeakMap<Page, LauncherOrigin>();

export function launcherVisitOrigin(destination: string, origin: LauncherOrigin) {
    const target = canonicalLauncherHistoryUrl(destination);
    const source = canonicalLauncherHistoryUrl(window.location.href);
    let response: Page | undefined;
    let finished = false;
    const finish = () => {
        finished = true;
        if (response) visitOrigins.delete(response);
        response = undefined;
    };

    return {
        onBeforeUpdate(page: Page) {
            if (finished || response) return;
            if (source && source === canonicalLauncherHistoryUrl(window.location.href)
                && target && matchesReloadPageUrl(target, page.url)) {
                response = page;
                visitOrigins.set(page, origin);
            }
        },
        onCancel: finish,
        onFinish: finish,
    };
}

function isArrival(value: unknown): value is Arrival {
    return typeof value === 'object'
        && value !== null
        && 'url' in value
        && typeof value.url === 'string'
        && (!('sourceUrl' in value) || typeof value.sourceUrl === 'string');
}

function historyPath(href: string): string | null {
    return canonicalLauncherHistoryUrl(href) ?? localPath(href);
}

function rememberedMarker(key: string, page?: Page): unknown {
    if (page === undefined || (page.rememberedState === undefined && window.history.state === null)) {
        return router.restore(key);
    }
    if (key === historyKey && lastWrite && lastWrite.props === page.props
        && router.restore(key) === lastWrite.arrival) {
        return lastWrite.arrival;
    }

    // Inertia 2.3.21のrestoreは欠けたキーを初期履歴から補う。popstateでは復号済みの当該Pageだけを読む。
    return page.rememberedState?.[key];
}

// 旧キーにはリンク別の起点が存在しない。戻る判定に使っていた項目だけを読む。
function withoutOrigin({ url, sourceUrl }: Arrival): Arrival {
    return sourceUrl === undefined ? { url } : { url, sourceUrl };
}

function readLegacyArrival(path: string, page?: Page): Arrival | null {
    const arrival = rememberedMarker(legacyHistoryKey, page);
    if (!isArrival(arrival)) {
        return null;
    }

    const launcher = canonicalLauncherHistoryUrl(arrival.url);
    if (launcher !== null) {
        return launcher === path ? withoutOrigin(arrival) : null;
    }

    const isStage = localPath(arrival.url) === path && path.startsWith('/projects?')
        && new URL(path, window.location.origin).searchParams.get('view') === 'stages';
    return isStage ? withoutOrigin(arrival) : null;
}

/** URL置換と再読込では、戻るの表示有無に関係なく現在の履歴項目の印を引き継ぐ。 */
export function readLinksLauncherArrival(page?: Page): Arrival | null {
    const path = historyPath(window.location.href);
    if (path === null) {
        return null;
    }
    const arrival = rememberedMarker(historyKey, page);

    if (arrival === undefined || arrival === null) {
        return readLegacyArrival(path, page);
    }

    if (!isArrival(arrival) || arrival.url !== path) return null;
    if (arrival.origin !== undefined && !validOrigin(arrival.origin, arrival.sourceUrl, path)) {
        return withoutOrigin(arrival);
    }
    return arrival;
}

/** ボタンを押した時点の項目だけから復帰先を決める。URLを新規visitの宛先にはしない。 */
export function launcherBackTarget(page: Page) {
    const arrival = readLinksLauncherArrival(page);
    const origin = arrival?.origin;
    if (!arrival?.sourceUrl || origin?.returnEffectId !== 'fade' || !origin.returnColor) return undefined;
    const source = canonicalLauncherHistoryUrl(arrival.sourceUrl);
    const matchesUrl = (href: string) => source !== null && canonicalLauncherHistoryUrl(href) === source;
    return {
        color: origin.returnColor,
        matchesUrl,
        matchesPage(restored: Page) {
            const launcher = restored.props.linksLauncher as { linksLauncherKey?: string } | undefined;
            return restored.component === page.component && matchesUrl(restored.url)
                && launcher?.linksLauncherKey === origin.sourceLauncherKey
                && restored.props.selectedLinkKey === origin.sourceLinkKey;
        },
    };
}

/** アプリ内で遷移してできた履歴項目に、画面内で戻れる状態を残します。 */
export function rememberLinksLauncherArrival(page: Page, sourceUrl?: string, origin?: LauncherOrigin): void {
    const url = historyPath(page.url);

    if (url === null || url !== historyPath(window.location.href)) {
        return;
    }

    const source = sourceUrl === undefined ? null : historyPath(sourceUrl);
    const arrival: Arrival = {
        url,
        ...(source !== null ? { sourceUrl: source } : {}),
        ...(validOrigin(origin, sourceUrl, url) ? { origin } : {}),
    };
    lastWrite = { props: page.props, arrival };
    router.remember(arrival, historyKey);
    window.dispatchEvent(new Event(historyChangedEvent));
}

type ReloadScope = 'launcher' | 'local';

function matchesReloadPageUrl(browserUrl: string, responseUrl: string, scope: ReloadScope = 'launcher'): boolean {
    const normalize = scope === 'local' ? localPath : canonicalLauncherHistoryUrl;
    const browserPath = normalize(browserUrl);
    const responsePath = normalize(responseUrl);
    if (browserPath === null || responsePath === null) {
        return false;
    }

    const browser = new URL(browserPath, window.location.origin);
    const response = new URL(responsePath, window.location.origin);
    // サーバーによるキー順・符号化の違いを許容し、同名キーの値の順序と件数は保つ。
    browser.searchParams.sort();
    response.searchParams.sort();

    return browser.pathname === response.pathname && browser.search === response.search
        && (response.hash === '' || response.hash === browser.hash);
}

/**
 * Inertiaは再読込時にrememberedStateを消すため、初期化より前に現在の項目を読みます。
 * 同じ画面の応答なら、初期化時に新しい項目が増えないようブラウザーのURL表記を保ちます。
 * localは呼び出し側が対象画面を限定する場合に使い、旧一覧のURL変換は行いません。
 */
export function prepareLinksLauncherHistoryReload<TProps extends PageProps>(
    initialPage: Page<TProps>,
    scope: ReloadScope = 'launcher',
): Page<TProps> {
    const navigation = performance.getEntriesByType('navigation')[0];

    if (!(navigation && 'type' in navigation && navigation.type === 'reload')
        || !window.history.state?.page) {
        return initialPage;
    }

    const initialUrl = localPath(window.location.href);
    // createInertiaAppがsetupの前に履歴を復号します。Appの描画でrouter.initが走る前に取得します。
    const arrival = readLinksLauncherArrival();
    if (initialUrl === null || arrival === null || !matchesReloadPageUrl(initialUrl, initialPage.url, scope)) {
        return initialPage;
    }

    const stop = router.on('navigate', ({ detail: { page } }) => {
        stop();
        if (page.component === initialPage.component && page.props === initialPage.props
            && localPath(page.url) === initialUrl) {
            rememberLinksLauncherArrival(page, arrival.sourceUrl, arrival.origin);
        }
    });

    return { ...initialPage, url: initialUrl };
}

/**
 * 旧版の履歴を開くとInertiaはそのPageを表示せず、元URLをGETして同じ項目を置換する。
 * 復号した旧項目から到着印だけを読み、そのGETが現在の公開画面を取得できたときに引き継ぐ。
 */
export function observeStaleLauncherArrival(version: Page['version'], legacyShow: string, currentShow: string): () => void {
    type Refresh = {
        entry: unknown;
        source: string;
        target: string;
        arrival: Promise<Arrival | null>;
        visit?: PendingVisit;
        response?: Page;
        succeeded?: boolean;
    };
    let refresh: Refresh | undefined;
    const clear = () => { refresh = undefined; };
    const capture = () => {
        clear();
        const source = localPath(window.location.href);
        const target = canonicalLauncherHistoryUrl(window.location.href);
        if (!version || source === null || target === null || !window.history.state?.page) {
            return;
        }

        const arrival = router.decryptHistory().then((saved) => {
            const legacy = source !== target;
            const marker = saved.rememberedState?.[legacy ? legacyHistoryKey : historyKey];
            const matches = saved.component === (legacy ? legacyShow : currentShow) && typeof saved.url === 'string'
                && typeof saved.version === 'string' && saved.version.length > 0 && saved.version !== version
                && localPath(saved.url) === source && isArrival(marker)
                && localPath(marker.url) === source;
            if (!matches) return null;
            return legacy ? withoutOrigin(marker) : marker;
        }, () => null);
        refresh = { entry: window.history.state, source, target, arrival };
    };

    window.addEventListener('popstate', capture);
    const stops = [
        router.on('start', ({ detail: { visit } }) => {
            if (refresh && !refresh.visit && refresh.entry === window.history.state && visit.replace
                && visit.preserveState === true && visit.preserveScroll === true
                && visit.method === 'get' && !visit.async && !visit.prefetch
                && localPath(visit.url.href) === refresh.source) {
                refresh.visit = visit;
            } else {
                clear();
            }
        }),
        router.on('beforeUpdate', ({ detail: { page } }) => {
            // HTTPのPage URLはqueryを並べ替えることがあり、fragmentも送信されない。
            if (refresh?.visit && refresh.entry === window.history.state && page.component === currentShow
                && page.version === version
                && localPath(page.url)?.split(/[?#]/, 1)[0] === refresh.target.split(/[?#]/, 1)[0]) {
                // preserveStateでInertiaが複製した印は、元の項目に対応することを確認してから戻す。
                if (page.rememberedState && (historyKey in page.rememberedState || legacyHistoryKey in page.rememberedState)) {
                    const rememberedState = { ...page.rememberedState };
                    delete rememberedState[historyKey];
                    delete rememberedState[legacyHistoryKey];
                    page.rememberedState = rememberedState;
                }
                refresh.response = page;
            } else {
                clear();
            }
        }),
        router.on('success', ({ detail: { page } }) => {
            if (refresh?.response === page) {
                refresh.succeeded = true;
            }
        }),
        router.on('finish', ({ detail: { visit } }) => {
            const pending = refresh;
            if (!pending || pending.visit !== visit) {
                return;
            }
            const page = pending.response;
            if (!visit.completed || !pending.succeeded || !page) {
                clear();
                return;
            }
            const freshEntry = window.history.state;
            void pending.arrival.then((arrival) => {
                if (refresh !== pending) {
                    return;
                }
                if (arrival === null || freshEntry !== window.history.state || localPath(window.location.href) !== localPath(page.url)) {
                    clear();
                    return;
                }
                if (localPath(page.url) === pending.target) {
                    clear();
                    rememberLinksLauncherArrival(page, arrival.sourceUrl, arrival.origin);
                    return;
                }

                // 最新のpropsを保持し、同じ履歴項目のURLだけを元のquery・fragmentへ戻す。
                router.replace({
                    url: pending.target,
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: (updated) => {
                        if (refresh === pending && updated.component === currentShow && updated.version === version
                            && updated.props === page.props && localPath(updated.url) === pending.target) {
                            rememberLinksLauncherArrival(updated, arrival.sourceUrl, arrival.origin);
                        }
                    },
                    onFinish: () => {
                        if (refresh === pending) clear();
                    },
                });
            });
        }),
        router.on('navigate', clear), // 置換GETはnavigateを発行しない。他の履歴へ移れば引き継がない。
        router.on('error', clear),
        router.on('invalid', clear),
        router.on('exception', clear),
    ];

    return () => {
        clear();
        window.removeEventListener('popstate', capture);
        stops.forEach((stop) => stop());
    };
}

/**
 * 同じPageの更新と履歴追加を同定し、Inertiaの遷移成功時に履歴へ保存します。
 * 初期表示や履歴復帰のnavigateだけでは、新しい遷移として扱いません。
 */
export function observeLinksLauncherArrivals(
    isTargetPage: (page: { component: string; url: string }) => boolean,
    timing: 'immediate' | 'afterVisit' = 'immediate',
): () => void {
    let candidate: { page: Page; sourceUrl?: string; pushed: boolean } | null = null;

    const stops = [
        router.on('beforeUpdate', ({ detail: { page } }) => {
            // beforeUpdateはpush前なので、その履歴項目から実際に戻るURLを取得できる。
            candidate = isTargetPage(page)
                ? { page, sourceUrl: historyPath(window.location.href) ?? undefined, pushed: false }
                : null;
        }),
        router.on('navigate', ({ detail: { page } }) => {
            if (candidate?.page === page) {
                candidate.pushed = true;
            }
        }),
        router.on('success', ({ detail: { page } }) => {
            if (candidate?.page !== page) {
                return;
            }

            const { pushed, sourceUrl } = candidate;
            candidate = null;
            // navigate中に履歴へ書くとInertiaが処理中のPage参照が変わるため、成功時まで待ちます。
            if (pushed) {
                const origin = visitOrigins.get(page);
                visitOrigins.delete(page);
                // Inertiaのglobal successはvisit.onSuccessより先。rememberによるPage差替えを
                // CommitObserverとvisitが同じPageを照合した後に回せるようにする。
                const remember = () => rememberLinksLauncherArrival(page, sourceUrl, origin);
                if (timing === 'afterVisit') queueMicrotask(remember);
                else remember();
            }
        }),
        router.on('error', () => {
            candidate = null;
        }),
    ];

    return () => {
        candidate = null;
        stops.forEach((stop) => stop());
    };
}

function subscribe(listener: () => void): () => void {
    const stop = router.on('navigate', listener);
    window.addEventListener(historyChangedEvent, listener);

    return () => {
        stop();
        window.removeEventListener(historyChangedEvent, listener);
    };
}

export default function useLinksLauncherHistory(topUrl?: string, topAliases?: readonly string[]): boolean {
    const page = usePage();
    const showHistoryBack = useSyncExternalStore(subscribe, () => {
        const arrival = readLinksLauncherArrival(page);
        if (arrival === null) {
            return false;
        }
        if (arrival.sourceUrl && topAliases?.includes(arrival.sourceUrl)) return false;
        const topPath = topUrl === undefined ? null : historyPath(topUrl);
        return topPath === null || arrival.sourceUrl === undefined || historyPath(arrival.sourceUrl) !== topPath;
    }, () => false);

    useEffect(() => {
        // 旧Pageのreplaceより先にrememberすると、Inertiaが旧URLを履歴へ書き戻す。
        const url = historyPath(window.location.href);
        if (url !== null && localPath(page.url) === url && rememberedMarker(historyKey, page) == null) {
            const arrival = readLegacyArrival(url, page);
            if (arrival !== null) {
                rememberLinksLauncherArrival(page, arrival.sourceUrl, arrival.origin);
            }
        }
    }, [page]);

    return showHistoryBack;
}
