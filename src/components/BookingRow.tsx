import { component$, useStyles$ } from '@qwik.dev/core';
import styles from '../routes/bookings/index.scss?inline';

export interface BookingRowProps {
    cooksName: string;
    status: string;
    rescheduleRequest?: any;
    actions?: any;
    cancelBox?: any;
}

export const BookingRow = component$<BookingRowProps>(({ cooksName, status, rescheduleRequest, actions, cancelBox }) => {
    useStyles$(styles);
    return (
        <li class="day-booking-row">
            <span class="n">
                {cooksName} {rescheduleRequest ? <span class="badge reschedule">Reschedule requested</span> : null}
            </span>
            <span class={`s ${status.toLowerCase()}`}>{status}</span>
            <span class="actions" style={{ justifySelf: 'end' }}>
                {actions}
            </span>
            {cancelBox}
        </li>
    );
});
