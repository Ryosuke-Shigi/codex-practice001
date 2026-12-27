import { Leaf, Lightbulb } from 'lucide-react';
import type { CSSProperties } from 'react';

export type Scene = {
    readonly sky?: string;
    readonly meadow?: string;
    readonly portrait?: string;
    readonly flowers?: string;
    readonly city?: string;
    readonly gate?: {
        readonly inside: string;
        readonly frame: string;
        readonly left: string;
        readonly right: string;
    };
};

function Layer({ name, src }: { name: string; src?: string }) {
    if (!src) return null;
    return <div className={'guide-' + name} style={{ backgroundImage: `url("${src}")` }} />;
}

/** 操作部の背面で、同じ開口部を基準に門と見通しを重ねる。 */
export default function GuideScene({ scene }: { scene?: Scene | null }) {
    const gate = scene?.gate;
    const wide = scene?.meadow ?? scene?.city;
    return (
        <div className="guide-scene" aria-hidden="true">
            <Layer name="sky" src={scene?.sky} />
            {wide && (
                <div
                    className={scene?.meadow ? 'guide-meadow' : 'guide-city'}
                    style={{
                        '--scene-wide': `url("${wide}")`,
                        '--scene-portrait': scene?.portrait && `url("${scene.portrait}")`,
                    } as CSSProperties}
                />
            )}
            {gate && (
                <div className="guide-gate">
                    <Layer name="gate-inside" src={gate.inside} />
                    <Layer name="gate-frame" src={gate.frame} />
                    <Layer name="gate-left" src={gate.left} />
                    <Layer name="gate-right" src={gate.right} />
                    {/* 行き先が未定の両側は背景の意匠のみ。 */}
                    <span className="guide-orb guide-leaf"><Leaf /></span>
                    <span className="guide-orb guide-light"><Lightbulb /></span>
                </div>
            )}
            <Layer name="flowers" src={scene?.flowers} />
        </div>
    );
}
