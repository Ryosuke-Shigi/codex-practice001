import { Head, usePage } from '@inertiajs/react';
import type { CSSProperties } from 'react';

import { usePageTransition } from '@/Components/Common/PageTransition/PageTransition';
import useLinksLauncherHistory, { readLinksLauncherArrival } from '@/Hooks/useLinksLauncherHistory';

type Props = {
    readonly title: string;
    readonly body: string;
    readonly color: string;
    readonly illustration: string | null;
    readonly sections: readonly { readonly heading: string; readonly image: string; readonly feature: string; readonly items: readonly string[] }[];
    readonly navigation: { readonly parentUrl: string; readonly topUrl: string };
};

export default function Introduction({ title, body, navigation, color, illustration, sections }: Props) {
    const page = usePage();
    const transition = usePageTransition();
    const canGoBack = useLinksLauncherHistory(navigation.topUrl);

    return (
        <main className="guide-introduction" style={{ '--topic': color } as CSSProperties}>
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
            </nav>
            <article>
                <h1 tabIndex={-1} data-page-transition-arrival-focus ref={heading => heading?.focus({ preventScroll: true })}>{title}</h1>
                <p className="guide-lead">{body}</p>
                {illustration && <div className="guide-illustration" aria-hidden="true" style={{ backgroundImage: `url("${illustration}")` }} />}
                {sections.map(({ heading, image, feature, items }) => (
                    <details key={heading}>
                        <summary>
                            <img src={image} alt="" width="120" height="80" />
                            <span>{heading}</span>
                        </summary>
                        <p>{feature}</p>
                        {items.length > 0 && (
                            <ul>
                                {items.map(item => <li key={item}>{item}</li>)}
                            </ul>
                        )}
                    </details>
                ))}
            </article>
        </main>
    );
}
