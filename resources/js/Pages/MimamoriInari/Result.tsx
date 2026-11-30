import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import InariHeader from '../../Components/MimamoriInari/InariHeader';
import MilestoneCards from '../../Components/MimamoriInari/MilestoneCards';
import type { MimamoriInariResultProps } from './types';

export default function Result({ currentAge, events, unavailableEvents }: MimamoriInariResultProps) {
    const heading = useRef<HTMLHeadingElement>(null);
    const reinputStarted = useRef(false);
    useEffect(() => {
        heading.current?.focus();
    }, []);

    return (
        <main className="inari-page inari-result">
            <Head title="みまもりイナリ" />
            <InariHeader />
            <section className="inari-result-summary" aria-labelledby="inari-result-heading">
                <div>
                    <h2 ref={heading} id="inari-result-heading" tabIndex={-1}>これからの記念日</h2>
                    <p className="inari-age">{currentAge.years}歳{currentAge.months}か月</p>
                </div>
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
