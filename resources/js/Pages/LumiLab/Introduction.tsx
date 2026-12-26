import { Head, Link } from '@inertiajs/react';

import useLinksLauncherHistory from '@/Hooks/useLinksLauncherHistory';

type Props = {
    readonly title: string;
    readonly body: string;
    readonly navigation: { readonly parentUrl: string; readonly topUrl: string };
};

export default function Introduction({ title, body, navigation }: Props) {
    const canGoBack = useLinksLauncherHistory(navigation.topUrl);

    return (
        <main className="guide-introduction">
            <Head title={title + ' | Lumilab'} />
            <nav aria-label="サービス案内">
                {canGoBack ? (
                    <button type="button" onClick={() => window.history.back()}>一覧に戻る</button>
                ) : (
                    <Link href={navigation.parentUrl} replace>一覧に戻る</Link>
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
