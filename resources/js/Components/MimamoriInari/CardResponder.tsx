import type { MimamoriInariCard } from '../../Pages/MimamoriInari/types';
import CelebrationCard from './CelebrationCard';
import SupportCard from './SupportCard';

export default function CardResponder({ event }: { readonly event: MimamoriInariCard }) {
    if (event.category === 'celebration') {
        return <CelebrationCard event={event} />;
    }
    return <SupportCard event={event} />;
}
