import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef } from 'react';

import { usePageTransition } from '@/Components/Common/PageTransition/PageTransition';
import GuideScene, { type Scene } from '@/Components/LumiLab/GuideScene';

type Props = {
    readonly enterUrl: string;
    readonly scene?: Scene | null;
    readonly tagline?: string | null;
};

export default function Top({ enterUrl, scene, tagline }: Props) {
    const transition = usePageTransition();
    const entry = useRef<HTMLAnchorElement>(null);
    useEffect(() => {
        if (!transition.inProgress) entry.current?.focus({ preventScroll: true });
    }, [transition.inProgress, transition.shouldAnimate]);

    return (
        <main className="guide-top" translate="no">
            <Head title="サービス案内 | Lumilab" />
            <GuideScene scene={scene} />
            <header>
                <h1 lang="en">
                    <img src="/images/lumilab/top/brand-mark.png" alt="" />
                    <img src="/images/lumilab/top/wordmark.svg" alt="Lumilab" />
                </h1>
                {tagline && <img className="guide-tagline" src="/images/lumilab/top/tagline.svg?v=2" alt={tagline} />}
            </header>
            {transition.shouldAnimate ? (
                <a
                    href={enterUrl}
                    ref={entry}
                    onClick={(event) => {
                        if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey
                            || event.metaKey || event.shiftKey) return;
                        event.preventDefault();
                        transition.visit(enterUrl);
                    }}
                >ENTER</a>
            ) : (
                <Link href={enterUrl} ref={entry}>ENTER</Link>
            )}
        </main>
    );
}
