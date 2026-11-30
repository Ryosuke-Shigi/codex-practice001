import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import InariHeader, { useDocumentHidden } from '../../Components/MimamoriInari/InariHeader';
import MilestoneCards from '../../Components/MimamoriInari/MilestoneCards';
import type { MimamoriInariResultProps } from './types';

export default function Result({ currentAge, events, unavailableEvents }: MimamoriInariResultProps) {
    const heading = useRef<HTMLHeadingElement>(null);
    const reinputStarted = useRef(false);
    const documentHidden = useDocumentHidden();
    useEffect(() => {
        heading.current?.focus();
    }, []);

    return (
        <main className="inari-page inari-result" data-document-hidden={documentHidden}>
            <Head title="みまもりイナリ" />
            <InariHeader result />
            <section className="inari-result-summary" aria-labelledby="inari-result-heading">
                <h2 ref={heading} id="inari-result-heading" tabIndex={-1} className="sr-only">これからの記念日</h2>
                <p className="inari-age">{currentAge.years}歳{currentAge.months}か月</p>
                <Link
                    href="/mimamori-inari"
                    method="get"
                    preserveState={false}
                    prefetch={false}
                    className="inari-secondary"
                    onBefore={() => !reinputStarted.current}
                    onStart={() => { reinputStarted.current = true; }}
                    onFinish={() => { reinputStarted.current = false; }}
                >
                    もう一度入力する
                </Link>
            </section>
            <MilestoneCards events={events} unavailableEvents={unavailableEvents} />
        </main>
    );
}
