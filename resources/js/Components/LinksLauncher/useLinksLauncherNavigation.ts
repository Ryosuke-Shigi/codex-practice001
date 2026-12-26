import { router, usePage } from '@inertiajs/react';
import { AxiosHeaders } from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';

import { usePageTransition } from '@/Components/Common/PageTransition/PageTransition';
import useLinksLauncherHistory, {
    canonicalLauncherHistoryUrl,
    launcherBackTarget,
    launcherVisitOrigin,
    readLinksLauncherArrival,
    rememberLinksLauncherArrival,
} from '@/Hooks/useLinksLauncherHistory';

import type { LinksLauncherDirection, LinksLauncherLink, LinksLauncherPageProps } from './types';

const visitHeader = 'X-Links-Launcher-Visit';
let visitSequence = 0;

function requestUrl(href: string): string | null {
    try {
        const url = new URL(href, window.location.origin);
        url.hash = '';

        return url.href;
    } catch {
        return null;
    }
}

type Selection = {
    launcherKey: string;
    serverKey: string | null;
    linkKey: string;
};

export default function useLinksLauncherNavigation({
    linksLauncher,
    selectedLinkKey,
    linkList: { links },
    navigation: { topUrl, topAliases },
}: LinksLauncherPageProps) {
    const page = usePage();
    const showHistoryBack = useLinksLauncherHistory(topUrl, topAliases);
    const [selection, setSelection] = useState<Selection | null>(null);
    const [isNavigating, setIsNavigating] = useState(false);
    const navigating = useRef(false);
    const mounted = useRef(true);
    const stopInvalidListener = useRef<(() => void) | null>(null);
    const clearInvalidListener = useCallback(() => {
        stopInvalidListener.current?.();
        stopInvalidListener.current = null;
    }, []);

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
            clearInvalidListener();
        };
    }, [clearInvalidListener]);

    const launcherKey = linksLauncher.linksLauncherKey;
    const requestedKey = selection?.launcherKey === launcherKey
        && selection.serverKey === selectedLinkKey
        ? selection.linkKey
        : selectedLinkKey;
    const selectedIndex = Math.max(0, links.findIndex((link) => link.linkKey === requestedKey));
    const selected = links[selectedIndex] ?? null;
    const transition = usePageTransition(selected?.forwardEffect);
    const canSwitch = links.length > 1;

    const selecting = useRef(false);
    const selectByKey = useCallback((linkKey: string, onSelected?: () => void) => {
        if (transition.inProgress || navigating.current || selecting.current
            || (!onSelected && linkKey === selected?.linkKey) || !links.some((link) => link.linkKey === linkKey)) {
            return;
        }

        const url = new URL(canonicalLauncherHistoryUrl(page.url) ?? page.url, window.location.origin);
        url.searchParams.set('selectedLinkKey', linkKey);
        const href = url.pathname + url.search + url.hash;
        const arrival = readLinksLauncherArrival(page);
        let replacementProps: typeof page.props | undefined;

        if (onSelected) selecting.current = true;
        setSelection({ launcherKey, serverKey: selectedLinkKey, linkKey });
        router.replace({
            url: href,
            props: (currentProps) => {
                replacementProps = { ...currentProps, selectedLinkKey: linkKey };
                return replacementProps;
            },
            preserveScroll: true,
            preserveState: true,
            onSuccess: (replaced) => {
                // 同じURLの別の履歴項目へ戻った場合は、その項目に印を移さない。
                if (!mounted.current || replaced.url !== href || replaced.props !== replacementProps) return;
                if (arrival !== null) rememberLinksLauncherArrival(replaced, arrival.sourceUrl, arrival.origin);
                onSelected?.();
            },
            onFinish: () => { selecting.current = false; },
        });
    }, [launcherKey, links, page, selected?.linkKey, selectedLinkKey, transition.inProgress]);

    const select = useCallback((offset: LinksLauncherDirection) => {
        if (canSwitch) {
            selectByKey(links[(selectedIndex + offset + links.length) % links.length].linkKey);
        }
    }, [canSwitch, links, selectByKey, selectedIndex]);

    const openLink = useCallback((selected: LinksLauncherLink | null) => {
        if (!selected?.destinationUrl || transition.inProgress || navigating.current) {
            return;
        }

        const destination = selected.destinationUrl;
        const target = new URL(destination, window.location.origin);
        if (target.origin !== window.location.origin) {
            // Portfolio専用入口のONは動き軽減時も外部リンクの別タブ指定に使います。
            if (transition.enabled) window.open(destination, '_blank', 'noopener');
            else window.location.assign(destination);
            return;
        }

        const visitId = String(++visitSequence);
        const destinationRequestUrl = requestUrl(destination);

        const finish = () => {
            clearInvalidListener();
            navigating.current = false;
            if (mounted.current) setIsNavigating(false);
        };

        navigating.current = true;
        setIsNavigating(true);
        const accepted = transition.visit(destination, {
            headers: { [visitHeader]: visitId },
            ...launcherVisitOrigin(destination, {
                sourceLauncherKey: launcherKey,
                sourceLinkKey: selected.linkKey,
                returnEffectId: selected.returnEffect ?? null,
                ...(selected.returnEffect === 'fade' && transition.color ? { returnColor: transition.color } : {}),
            }),
            onStart: () => {
                // Inertiaは通常のHTMLをモーダルにするため、自分のGETに限って通常遷移へ切り替えます。
                stopInvalidListener.current = router.on('invalid', (event) => {
                    const { config, status, headers } = event.detail.response;
                    if (event.defaultPrevented
                        || config.headers.get(visitHeader) !== visitId
                        || config.method?.toLowerCase() !== 'get'
                        || config.url === undefined
                        || requestUrl(config.url) !== destinationRequestUrl
                        || status < 200
                        || status >= 300) {
                        return;
                    }

                    const contentType = headers instanceof AxiosHeaders
                        ? headers.get('Content-Type')
                        : headers['content-type'] ?? headers['Content-Type'];
                    if (typeof contentType !== 'string'
                        || contentType.split(';', 1)[0].trim().toLowerCase() !== 'text/html') {
                        return;
                    }

                    event.preventDefault();
                    clearInvalidListener();
                    window.location.assign(destination);
                });
            },
        }, finish);
        if (!accepted) finish();
    }, [clearInvalidListener, launcherKey, transition]);

    const openSelected = useCallback(() => openLink(selected), [openLink, selected]);

    // 一覧の履歴項目を書き換えてから、押された項目そのものを開く。直前の選択値は参照しない。
    const openByKey = (linkKey: string) => {
        const link = links.find(item => item.linkKey === linkKey);
        if (link?.destinationUrl) selectByKey(linkKey, () => openLink(link));
    };

    const goBack = () => {
        if (!showHistoryBack || navigating.current || transition.inProgress) return;
        transition.back(launcherBackTarget(page), readLinksLauncherArrival(page)?.sourceUrl);
    };

    const goTop = () => {
        const source = readLinksLauncherArrival(page)?.sourceUrl;
        if (transition.hasTargets && source && (source === topUrl || topAliases?.includes(source))) {
            transition.back(undefined, source);
            return;
        }
        transition.visit(topUrl);
    };

    return {
        goTop,
        goBack,
        isDeciding: () => selecting.current || navigating.current,
        showHistoryBack,
        canSwitch,
        isNavigating,
        openSelected,
        openByKey,
        select,
        selectByKey,
        selected,
        selectedIndex,
        previous: canSwitch ? links[(selectedIndex - 1 + links.length) % links.length] : null,
        next: canSwitch ? links[(selectedIndex + 1) % links.length] : null,
    };
}
