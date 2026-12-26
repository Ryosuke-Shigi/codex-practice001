import { Head, Link } from '@inertiajs/react';

function focusEntry(element: unknown) {
    if (element instanceof HTMLAnchorElement) element.focus({ preventScroll: true });
}

export default function Top({ enterUrl }: { readonly enterUrl: string }) {
    return (
        <main className="guide-top">
            <Head title="サービス案内 | LumiLab" />
            <header>
                <p lang="en">LumiLab</p>
                <h1>サービス案内</h1>
                <Link href={enterUrl} ref={focusEntry}>ENTER</Link>
            </header>
        </main>
    );
}
