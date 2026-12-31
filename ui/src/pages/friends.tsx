import { Fragment, h } from 'preact'
import { circleAPI, friendAPI } from '../api'
import { useUser } from '../auth'
import { ErrorFetchError } from './error-fetch-error'
import { useCallback, useMemo } from 'preact/hooks'
import { UserList } from '../components/user-list'
import { bind } from '@abibby/bind'
import { useOpenModal } from '../components/modal'
import styles from './friends.module.css'
import { Edit } from 'preact-feather'

export function Friends() {
    const [user, userLoading] = useUser()
    const [friends, friendErr] = friendAPI.useList()
    const [circles, circleErr] = circleAPI.useList({})
    const openModal = useOpenModal()

    const circlesSorted = useMemo(() => {
        if (!circles) {
            return circles
        }
        return circles.slice().sort((a, b) => {
            return a.name.localeCompare(b.name)
        })
    }, [circles])

    const editCircle = useCallback(
        (circleID: number) => {
            openModal(`/circle/${circleID}/edit`)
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
            <h1>Circles</h1>
            {circlesSorted?.map(circle => (
                <section key={circle.id}>
                    <div class={styles.circleHeader}>
                        <h3>{circle.name} Circle</h3>
                        {circle.user_circles.some(
                            userCircle =>
                                userCircle.user.id === user.id &&
                                userCircle.role === 'admin',
                        ) && (
                            <button
                                class='plain'
                                aria-label={`Edit ${circle.name} circle`}
                                onClick={bind(editCircle, circle.id)}
                            >
                                <Edit />
                            </button>
                        )}
                    </div>
                    <UserList
                        users={circle.user_circles
                            .map(userCircle => userCircle.user)
                            .filter(circleUser => circleUser.id !== user.id)}
                    />
                </section>
            ))}
            <button
                class={`primary ${styles.createCircle}`}
                onClick={() => openModal('/circle/create')}
            >
                Create circle
            </button>
            <section>
                <h3>Friends</h3>
                <UserList users={friends} />
            </section>
        </Fragment>
    )
}
