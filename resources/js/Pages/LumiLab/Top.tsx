import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef } from 'react';

import { usePageTransition } from '@/Components/Common/PageTransition/PageTransition';

export default function Top({ enterUrl }: { readonly enterUrl: string }) {
    const transition = usePageTransition();
    const entry = useRef<HTMLAnchorElement>(null);
    useEffect(() => {
        if (!transition.inProgress) entry.current?.focus({ preventScroll: true });
    }, [transition.inProgress, transition.shouldAnimate]);

    return (
        <main className="guide-top">
            <Head title="サービス案内 | LumiLab" />
            <header>
                <p lang="en">LumiLab</p>
                <h1>サービス案内</h1>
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
            </header>
        </main>
    );
}
