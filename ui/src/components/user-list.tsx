import { Fragment, h } from 'preact'
import { ChevronRight } from 'preact-feather'
import type { User, UserFriend } from '../api'
import { day, hour, minute } from '../time'
import styles from './entity-list.module.css'
import { useMemo } from 'preact/hooks'

export function UserList({
    users,
}: {
    users: User[] | UserFriend[] | undefined
}) {
    const usersSorted = useMemo(() => {
        if (!users) {
            return users
        }
        return Array.from(users).sort((a, b) => {
            return a.name.localeCompare(b.name)
        })
    }, [users])
    return (
        <ul class={styles.list}>
            {usersSorted?.map(user => (
                <li key={user.id}>
                    <UserListRow user={user} />
                </li>
            ))}
        </ul>
    )
}

function UserListRow({ user }: { user: User | UserFriend }) {
    const detail =
        'last_updated' in user && user.last_updated
            ? `Last updated ${formatDate(user.last_updated)}`
            : undefined
    const content = (
        <Fragment>
            <img class={styles.avatar} src={user.avatar_url} alt='' />
            <div class={styles.name}>{user.name}</div>
            {detail && <div class={styles.detail}>{detail}</div>}
            <ChevronRight class={styles.chevron} />
        </Fragment>
    )

    return (
        <a class={styles.row} href={`/list/${user.username}`}>
            {content}
        </a>
    )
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
        return relativeTimeFormatter.format(
            -Math.floor(diff / minute),
            'minutes',
        )
    }
    if (diff < day) {
        return relativeTimeFormatter.format(-Math.floor(diff / hour), 'hours')
    }
    if (diff < day * 7) {
        return relativeTimeFormatter.format(-Math.floor(diff / day), 'days')
    }
    return dateFormatter.format(d)
}
