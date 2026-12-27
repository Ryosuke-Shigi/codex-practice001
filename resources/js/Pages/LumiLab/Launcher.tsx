import { Head } from '@inertiajs/react';
import { Leaf, Lightbulb } from 'lucide-react';

import LinksLauncherView from '@/Components/LinksLauncher/LinksLauncherView';
import type { LinksLauncherPageProps } from '@/Components/LinksLauncher/types';
import GuideScene, { type Scene } from '@/Components/LumiLab/GuideScene';
import OrderedServices from '@/Components/LumiLab/OrderedServices';

type Props = LinksLauncherPageProps & {
    readonly scene?: Scene | null;
    readonly linksLauncher: { readonly fixedPresentation?: 'ordered-list' | null };
};

/**
 * Config の ordered-list だけを専用描画に解決する。事業選択の回転と中央拡大は共通カルーセルに委ねる。
 * 門は背景であり、表示方式の切替や選択履歴に参加しない。
 */
export default function Launcher(props: Props) {
    const fixedView = props.linksLauncher.fixedPresentation === 'ordered-list' ? OrderedServices : undefined;
    // 葉と電球は選択対象外。事業が複数なら実リンクだけで軌道を構成する。
    const decoration = !props.navigation.parentUrl && props.linkList.links.length === 1 ? (
        <div className="guide-placeholders">
            <button type="button" disabled className="guide-orb guide-leaf" aria-label="葉（準備中）"><Leaf /></button>
            <button type="button" disabled className="guide-orb guide-light" aria-label="電球（準備中）"><Lightbulb /></button>
        </div>
    ) : null;

    return (
        <div className={props.navigation.parentUrl ? 'guide-services' : 'guide-entrance'}>
            <Head title={props.linksLauncher.title + ' | Lumilab'} />
            <GuideScene scene={props.scene} />
            <LinksLauncherView
                {...props}
                fixedView={fixedView}
                headingImage={props.scene?.heading}
                carouselDecoration={decoration}
            />
        </div>
    );
}
