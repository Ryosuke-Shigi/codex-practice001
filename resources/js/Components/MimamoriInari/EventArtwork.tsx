import { useEffect, useRef, useState } from 'react';
import type { MimamoriInariArtworkKey } from '../../Pages/MimamoriInari/types';

const artworkDirectory = '/images/mimamoriinari/events';
// Bump this when replacing the animation at the same public asset paths.
const motionAssetVersion = '16';
const artworkKeys = {
    oshichiya: true,
    omiyamairi: true,
    okuizome: true,
    half_birthday: true,
    first_birthday: true,
    birthday: true,
    new_year: true,
    setsubun: true,
    hinamatsuri: true,
    childrens_day: true,
    tanabata: true,
    tsukimi: true,
    halloween: true,
    shichigosan: true,
    christmas: true,
    procedure: true,
    health_check: true,
    vaccination: true,
    weaning: true,
    toothbrushing: true,
    nursery: true,
    kindergarten: true,
    elementary_school: true,
    schoolbag: true,
} satisfies Record<MimamoriInariArtworkKey, true>;

const artworkSizes = '(orientation: landscape) and (max-height: 500px) 240px, (orientation: landscape) and (min-width: 1120px) 285px, (orientation: landscape) and (min-width: 900px) 25vw, (min-width: 1120px) 570px, 52vw';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
type StillStatus = 'pending' | 'loaded' | 'error';

export default function EventArtwork({ imageKey }: { readonly imageKey: MimamoriInariArtworkKey }) {
    const artworkKey = Object.prototype.hasOwnProperty.call(artworkKeys, imageKey) ? imageKey : undefined;
    return <ArtworkSlot key={imageKey} artworkKey={artworkKey} />;
}

function ArtworkSlot({ artworkKey }: { readonly artworkKey: MimamoriInariArtworkKey | undefined }) {
    const artRef = useRef<HTMLDivElement>(null);
    const [view, setView] = useState({ visible: false, requested: typeof IntersectionObserver !== 'function' });
    const [still, setStill] = useState<StillStatus>('pending');
    const [motionAllowed, setMotionAllowed] = useState(false);
    const [motionFailed, setMotionFailed] = useState(false);

    useEffect(() => {
        const target = artRef.current;
        if (!target || typeof IntersectionObserver !== 'function') {
            return;
        }
        const observer = new IntersectionObserver((entries) => {
            const latest = entries[entries.length - 1];
            if (!latest) {
                return;
            }
            const visible = latest.isIntersecting && latest.intersectionRatio >= 0.05;
            setView((previous) => ({
                visible,
                requested: previous.requested || entries.some((entry) => entry.isIntersecting),
            }));
        }, { threshold: 0.05 });
        observer.observe(target);

        if (artworkKey === undefined) {
            return () => observer.disconnect();
        }

        const preference = window.matchMedia?.(reducedMotionQuery);
        const updateMotion = () => setMotionAllowed(!document.hidden && !preference?.matches);
        document.addEventListener('visibilitychange', updateMotion);
        preference?.addEventListener('change', updateMotion);
        updateMotion();
        return () => {
            observer.disconnect();
            document.removeEventListener('visibilitychange', updateMotion);
            preference?.removeEventListener('change', updateMotion);
        };
    }, [artworkKey]);

    const stillPath = artworkKey && artworkDirectory + '/' + artworkKey;
    const motionPath = artworkKey && artworkDirectory + '/motion/' + artworkKey;

    return (
        <div ref={artRef} className="inari-card-art" data-in-view={view.visible} aria-hidden="true">
            {still !== 'loaded' && (
                <img className="inari-card-mascot" src="/images/mimamoriinari/mascot/inari-default.svg" alt="" width="640" height="540" />
            )}
            {stillPath && view.requested && still !== 'error' && (
                <img
                    className="inari-art-request"
                    data-loaded={still === 'loaded'}
                    srcSet={stillPath + '-480.webp 480w, ' + stillPath + '.webp 960w'}
                    sizes={artworkSizes}
                    src={stillPath + '.webp'}
                    alt=""
                    width="960"
                    height="640"
                    decoding="async"
                    onLoad={() => setStill('loaded')}
                    onError={() => setStill('error')}
                />
            )}
            {stillPath && view.requested && still === 'pending' && (
                <span className="inari-art-loading">イラストを読み込んでいます…</span>
            )}
            {motionPath && still === 'loaded' && view.visible && motionAllowed && !motionFailed && (
                <LoopArtwork
                    path={motionPath}
                    assetVersion={artworkKey === 'tanabata' ? '14' : motionAssetVersion}
                    onError={() => setMotionFailed(true)}
                />
            )}
        </div>
    );
}

function LoopArtwork({ path, assetVersion, onError }: {
    readonly path: string;
    readonly assetVersion: string;
    readonly onError: () => void;
}) {
    const [loaded, setLoaded] = useState(false);
    const version = '.svg?v=' + assetVersion;
    const compactSource = path + '-480' + version;
    const fullSource = path + version;
    return (
        <img
            className="inari-art-motion"
            data-loaded={loaded}
            srcSet={compactSource + ' 480w, ' + fullSource + ' 960w'}
            sizes={artworkSizes}
            src={fullSource}
            alt=""
            width="960"
            height="640"
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={onError}
        />
    );
}
