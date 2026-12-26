import { Head, Link, usePage } from '@inertiajs/react';

import { usePageTransition } from '@/Components/Common/PageTransition/PageTransition';
import useLinksLauncherHistory, { readLinksLauncherArrival } from '@/Hooks/useLinksLauncherHistory';

type Props = {
    readonly title: string;
    readonly body: string;
    readonly navigation: { readonly parentUrl: string; readonly topUrl: string };
};

export default function Introduction({ title, body, navigation }: Props) {
    const page = usePage();
    const transition = usePageTransition();
    const canGoBack = useLinksLauncherHistory(navigation.topUrl);

    return (
        <main className="guide-introduction">
            <Head title={title + ' | Lumilab'} />
            <nav aria-label="サービス案内">
                {canGoBack ? (
                    <button type="button" onClick={() => transition.back(undefined, readLinksLauncherArrival(page)?.sourceUrl)}>一覧に戻る</button>
                ) : (
                    <a
                        href={navigation.parentUrl}
                        onClick={event => {
                            if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey
                                || event.metaKey || event.shiftKey) return;
                            event.preventDefault();
                            transition.visit(navigation.parentUrl, { replace: true });
                        }}
                    >一覧に戻る</a>
                )}
                <Link href={navigation.topUrl}>TOPへ</Link>
            </nav>
            <article>
                <p lang="en">Lumilab</p>
                <h1 tabIndex={-1} data-page-transition-arrival-focus ref={heading => heading?.focus({ preventScroll: true })}>{title}</h1>
                <p>{body}</p>
                <small>詳しいご案内は準備中です。</small>
            </article>
        </main>
    );
}
