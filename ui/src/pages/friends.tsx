import { Fragment, h } from 'preact'
import { circleAPI, friendAPI } from '../api'
import { useUser } from '../auth'
import { ErrorFetchError } from './error-fetch-error'
import { useCallback, useMemo } from 'preact/hooks'
import { EntityList } from '../components/entity-list'
import { bind } from '@abibby/bind'
import { useOpenModal } from '../components/modal'
import styles from './friends.module.css'
import { UserPlus } from 'preact-feather'

export function Friends() {
    const [user, userLoading] = useUser()
    const [friends, friendErr] = friendAPI.useList()
    const [circles, circleErr] = circleAPI.useList()
    const openModal = useOpenModal()

    const friendsSorted = useMemo(() => {
        if (!friends) {
            return friends
        }
        return Array.from(friends).sort((a, b) => {
            return a.name.localeCompare(b.name)
        })
    }, [friends])

    const addUser = useCallback(
        (circleID: number) => {
            openModal(`/circle/${circleID}/add-user`)
        },
        [openModal],
    )

    if (userLoading) {
        return <Fragment />
    }
    if (user === null) {
        return (
            <Fragment>
                <h1>Friends</h1>
                <p>Log in to view friends</p>
            </Fragment>
        )
    }

    if (friendErr !== undefined) {
        return <ErrorFetchError err={friendErr} />
    }
    if (circleErr !== undefined) {
        return <ErrorFetchError err={circleErr} />
    }

    return (
        <Fragment>
            <h1>Friends</h1>
            <EntityList items={friendsSorted} />
            {circles?.map(circle => (
                <section key={circle.id}>
                    <div class={styles.circleHeader}>
                        <h3>{circle.name} Circle</h3>
                        <button onClick={bind(addUser, circle.id)}>
                            <UserPlus />
                        </button>
                    </div>
                    <EntityList
                        items={circle.users
                            .filter(circleUser => circleUser.id !== user.id)
                            .slice()
                            .sort((a, b) => a.name.localeCompare(b.name))}
                    />
                </section>
            ))}
        </Fragment>
    )
}
