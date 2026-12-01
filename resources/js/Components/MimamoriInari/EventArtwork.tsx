import { useEffect, useReducer, useRef } from 'react';
import type { MimamoriInariEventKey } from '../../Pages/MimamoriInari/types';

const artworkDirectory = '/images/mimamoriinari/events';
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
} satisfies Record<MimamoriInariEventKey, true>;

const artworkSizes = '(orientation: landscape) and (max-height: 500px) 240px, (orientation: landscape) and (min-width: 1120px) 285px, (orientation: landscape) and (min-width: 900px) 25vw, (min-width: 1120px) 570px, 52vw';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const motionLifetime = 'inari-art-lifetime';
const motionFallbackMs = 2700;

type ArtworkState = {
    readonly visible: boolean;
    readonly requested: boolean;
    readonly still: 'pending' | 'loaded' | 'error';
    readonly motion: 'waiting' | 'loading' | 'playing' | 'finished';
};

type ArtworkAction =
    | { type: 'intersection'; visibility: readonly boolean[] }
    | { type: 'still-loaded' | 'motion-loaded'; motionAllowed: boolean }
    | { type: 'still-error' | 'finish-motion' };

function initialArtworkState(hasArtwork: boolean): ArtworkState {
    const canObserve = typeof IntersectionObserver === 'function';
    return {
        visible: false,
        requested: !canObserve,
        still: 'pending',
        motion: hasArtwork && canObserve ? 'waiting' : 'finished',
    };
}

function artworkReducer(state: ArtworkState, action: ArtworkAction): ArtworkState {
    switch (action.type) {
        case 'intersection': {
            let { visible, requested, motion } = state;
            for (const intersects of action.visibility) {
                // An exit consumes the first interval even if the same batch re-enters.
                if (visible && !intersects) {
                    motion = 'finished';
                }
                visible = intersects;
                requested ||= intersects;
            }
            return visible === state.visible && requested === state.requested && motion === state.motion
                ? state
                : { ...state, visible, requested, motion };
        }
        case 'still-loaded':
            if (state.still !== 'pending') {
                return state;
            }
            return {
                ...state,
                still: 'loaded',
                motion: state.motion === 'waiting' && state.visible && action.motionAllowed ? 'loading' : 'finished',
            };
        case 'still-error':
            return { ...state, still: 'error', motion: 'finished' };
        case 'motion-loaded':
            if (state.motion !== 'loading') {
                return state;
            }
            return { ...state, motion: state.visible && action.motionAllowed ? 'playing' : 'finished' };
        case 'finish-motion':
            return state.motion === 'finished' ? state : { ...state, motion: 'finished' };
    }
}

export default function EventArtwork({ imageKey }: { readonly imageKey: MimamoriInariEventKey }) {
    const artworkKey = Object.prototype.hasOwnProperty.call(artworkKeys, imageKey) ? imageKey : undefined;
    return <ArtworkSlot key={imageKey} artworkKey={artworkKey} />;
}

function ArtworkSlot({ artworkKey }: { readonly artworkKey: MimamoriInariEventKey | undefined }) {
    const artRef = useRef<HTMLDivElement>(null);
    const preferenceRef = useRef<MediaQueryList | undefined>(undefined);
    const [state, dispatch] = useReducer(artworkReducer, artworkKey !== undefined, initialArtworkState);

    useEffect(() => {
        const target = artRef.current;
        if (!target || typeof IntersectionObserver !== 'function') {
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            if (entries.length > 0) {
                dispatch({ type: 'intersection', visibility: entries.map((entry) => entry.isIntersecting) });
            }
        }, { threshold: 0.05 });
        observer.observe(target);

        if (artworkKey === undefined) {
            return () => observer.disconnect();
        }

        const preference = window.matchMedia?.(reducedMotionQuery);
        preferenceRef.current = preference;
        const onVisibility = () => {
            if (document.hidden) {
                dispatch({ type: 'finish-motion' });
            }
        };
        const onPreference = (event: MediaQueryListEvent) => {
            if (event.matches) {
                dispatch({ type: 'finish-motion' });
            }
        };
        document.addEventListener('visibilitychange', onVisibility);
        preference?.addEventListener('change', onPreference);
        if (document.hidden || preference?.matches) {
            dispatch({ type: 'finish-motion' });
        }
        return () => {
            observer.disconnect();
            document.removeEventListener('visibilitychange', onVisibility);
            preference?.removeEventListener('change', onPreference);
            preferenceRef.current = undefined;
        };
    }, [artworkKey]);

    useEffect(() => {
        if (state.motion !== 'playing') {
            return;
        }
        const timeout = window.setTimeout(() => dispatch({ type: 'finish-motion' }), motionFallbackMs);
        return () => window.clearTimeout(timeout);
    }, [state.motion]);

    const motionAllowed = () => !document.hidden && !preferenceRef.current?.matches;
    const stillPath = artworkKey && artworkDirectory + '/' + artworkKey;
    const motionPath = artworkKey && artworkDirectory + '/motion/' + artworkKey;

    return (
        <div ref={artRef} className="inari-card-art" data-in-view={state.visible} aria-hidden="true">
            {state.still !== 'loaded' && (
                <img className="inari-card-mascot" src="/images/mimamoriinari/mascot/inari-default.svg" alt="" width="640" height="540" />
            )}
            {stillPath && state.requested && state.still !== 'error' && (
                <img
                    className="inari-art-request"
                    data-loaded={state.still === 'loaded'}
                    srcSet={stillPath + '-480.webp 480w, ' + stillPath + '.webp 960w'}
                    sizes={artworkSizes}
                    src={stillPath + '.webp'}
                    alt=""
                    width="960"
                    height="640"
                    decoding="async"
                    onLoad={() => dispatch({ type: 'still-loaded', motionAllowed: motionAllowed() })}
                    onError={() => dispatch({ type: 'still-error' })}
                />
            )}
            {stillPath && state.requested && state.still === 'pending' && (
                <span className="inari-art-loading">イラストを読み込んでいます…</span>
            )}
            {motionPath && (state.motion === 'loading' || state.motion === 'playing') && (
                <img
                    className="inari-art-motion"
                    data-loaded={state.motion === 'playing'}
                    srcSet={motionPath + '-480.svg 480w, ' + motionPath + '.svg 960w'}
                    sizes={artworkSizes}
                    src={motionPath + '.svg'}
                    alt=""
                    width="960"
                    height="640"
                    decoding="async"
                    onLoad={() => dispatch({ type: 'motion-loaded', motionAllowed: motionAllowed() })}
                    onError={() => dispatch({ type: 'finish-motion' })}
                    onAnimationEnd={(event) => {
                        if (state.motion === 'playing' && event.target === event.currentTarget && event.animationName === motionLifetime) {
                            dispatch({ type: 'finish-motion' });
                        }
                    }}
                />
            )}
        </div>
    );
}
