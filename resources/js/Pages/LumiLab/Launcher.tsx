import { Head } from '@inertiajs/react';

import LinksLauncherView from '@/Components/LinksLauncher/LinksLauncherView';
import type { LinksLauncherPageProps } from '@/Components/LinksLauncher/types';

export default function Launcher(props: LinksLauncherPageProps) {
    return (
        <div className={props.navigation.parentUrl ? 'guide-services' : 'guide-entrance'}>
            <Head title={props.linksLauncher.title + ' | LumiLab'} />
            <LinksLauncherView {...props} />
        </div>
    );
}
