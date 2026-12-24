import { Fragment, h } from 'preact'
import { circleAPI, friendAPI } from '../api'
import { useUser } from '../auth'
import { ErrorFetchError } from './error-fetch-error'
import { useMemo } from 'preact/hooks'
import { EntityList } from '../components/entity-list'

export function Friends() {
    const [user, userLoading] = useUser()
    const [friends, friendErr] = friendAPI.useList()
    const [circles, circleErr] = circleAPI.useList()

    const friendsSorted = useMemo(() => {
        if (!friends) {
            return friends
        }
        return Array.from(friends).sort((a, b) => {
            return a.name.localeCompare(b.name)
        })
    }, [friends])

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
            {/* <h2>Circles</h2> */}
            {circles?.map(circle => (
                <section key={circle.id}>
                    <h3>{circle.name} Circle</h3>
                    <EntityList
                        items={circle.users
                            .slice()
                            .sort((a, b) => a.name.localeCompare(b.name))}
                    />
                </section>
            ))}
        </Fragment>
    )
}
