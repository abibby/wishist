import { h } from 'preact'
import { ChevronRight } from 'preact-feather'
import type { User, UserFriend } from '../api'
import { day, hour, minute } from '../time'
import styles from './entity-list.module.css'

export function EntityList({
    items,
}: {
    items: User[] | UserFriend[] | undefined
}) {
    return (
        <ul class={styles.list}>
            {items?.map(user => (
                <li key={user.id}>
                    <EntityListRow user={user} />
                </li>
            ))}
        </ul>
    )
}

function EntityListRow({ user }: { user: User | UserFriend }) {
    const detail = 'last_updated' in user
        ? `Last updated ${formatDate(user.last_updated)}`
        : undefined
    const content = (
        <>
            <img class={styles.avatar} src={user.avatar_url} alt='' />
            <div class={styles.name}>{user.name}</div>
            {detail && <div class={styles.detail}>{detail}</div>}
            <ChevronRight class={styles.chevron} />
        </>
    )

    return <a class={styles.row} href={`/list/${user.username}`}>{content}</a>
}

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en-CA', {
    style: 'long',
})
const dateFormatter = new Intl.DateTimeFormat('en-CA', {})

function formatDate(date: string): string {
    const d = new Date(date).getTime()
    const diff = Date.now() - d

    if (diff < minute) return 'Just now'
    if (diff < hour) {
        return relativeTimeFormatter.format(-Math.floor(diff / minute), 'minutes')
    }
    if (diff < day) {
        return relativeTimeFormatter.format(-Math.floor(diff / hour), 'hours')
    }
    if (diff < day * 7) {
        return relativeTimeFormatter.format(-Math.floor(diff / day), 'days')
    }
    return dateFormatter.format(d)
}
