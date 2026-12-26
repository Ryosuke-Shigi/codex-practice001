import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';

import {
    PageTransitionProvider,
    withPageTransitionCommitObserver,
} from '@/Components/Common/PageTransition/PageTransition';
import { observeLinksLauncherArrivals, prepareLinksLauncherHistoryReload } from '@/Hooks/useLinksLauncherHistory';
import Introduction from './Pages/LumiLab/Introduction';
import Launcher from './Pages/LumiLab/Launcher';
import Top from './Pages/LumiLab/Top';
import '../css/lumilab/top.css';

const tracksArrival = (name: string) => name === 'LumiLab/Launcher' || name === 'LumiLab/Introduction';

createInertiaApp({
    resolve(name) {
        if (name === 'LumiLab/Top') return withPageTransitionCommitObserver(Top);
        if (name === 'LumiLab/Launcher') return withPageTransitionCommitObserver(Launcher);
        if (name === 'LumiLab/Introduction') return withPageTransitionCommitObserver(Introduction);
        throw new Error(`Unknown page: ${name}`);
    },
    setup({ el, App, props }) {
        const stop = observeLinksLauncherArrivals(({ component }) => tracksArrival(component), 'afterVisit');
        import.meta.hot?.dispose(stop);
        // 再読込では到着履歴を維持し、直開きではサーバーの親リンクを使う。
        const initialPage = tracksArrival(props.initialPage.component)
            ? prepareLinksLauncherHistoryReload(props.initialPage, 'local')
            : props.initialPage;
        createRoot(el).render(
            <PageTransitionProvider root={el}>
                <App {...props} initialPage={initialPage} />
            </PageTransitionProvider>,
        );
    },
});
