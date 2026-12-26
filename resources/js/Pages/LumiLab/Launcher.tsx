import { Head } from '@inertiajs/react';

import LinksLauncherView from '@/Components/LinksLauncher/LinksLauncherView';
import type { LinksLauncherPageProps } from '@/Components/LinksLauncher/types';
import GuideScene, { type Scene } from '@/Components/LumiLab/GuideScene';
import OrderedServices from '@/Components/LumiLab/OrderedServices';

type Props = LinksLauncherPageProps & {
    readonly scene?: Scene | null;
    readonly linksLauncher: { readonly fixedPresentation?: 'ordered-list' | null };
};

export default function Launcher(props: Props) {
    const fixedView = props.linksLauncher.fixedPresentation === 'ordered-list' ? OrderedServices : undefined;
    return (
        <div className={props.navigation.parentUrl ? 'guide-services' : 'guide-entrance'}>
            <Head title={props.linksLauncher.title + ' | Lumilab'} />
            <GuideScene scene={props.scene} />
            <LinksLauncherView {...props} fixedView={fixedView} />
        </div>
    );
}
