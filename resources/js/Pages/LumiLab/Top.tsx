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
        <main className="guide-top">
            <Head title="サービス案内 | Lumilab" />
            <GuideScene scene={scene} />
            <header>
                <p lang="en">Lumilab</p>
                <h1>サービス案内</h1>
                {tagline && <p className="guide-tagline">{tagline}</p>}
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
