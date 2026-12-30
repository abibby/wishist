import { h } from 'preact'
import { useCallback, useEffect, useState } from 'preact/hooks'
import { useRoute } from 'preact-iso'
import { UserPlus, XCircle } from 'preact-feather'
import { bind } from '@abibby/bind'
import { circleAPI, friendAPI } from '../../api'
import { ErrorFetchError } from '../../pages/error-fetch-error'
import { Form } from '../form/form'
import { Input } from '../form/input'
import { Modal, ModalActions, useCloseModal } from '../modal'
import { Spinner } from '../spinner'
import { useUser } from '../../auth'
import styles from './circle-edit.module.css'

export function CircleEditModal() {
    const { params } = useRoute()
    const close = useCloseModal()
    const [name, setName] = useState('')
    const [user, setUser] = useState('')
    const [saving, setSaving] = useState(false)
    const [addingUser, setAddingUser] = useState(false)
    const [removingUserID, setRemovingUserID] = useState<number | null>(null)
    const [circles, err] = circleAPI.useList({ id: Number(params.id) })
    const [friends] = friendAPI.useList()
    const circle = circles?.[0]
    const [currentUser] = useUser()

    useEffect(() => {
        setName(circle?.name ?? '')
    }, [circle?.name])

    const save = useCallback(async () => {
        if (!circle || saving || name.trim() === '') return
        setSaving(true)
        try {
            await circleAPI.update({ id: circle.id, name: name.trim() })
            close()
        } finally {
            setSaving(false)
        }
    }, [circle, close, name, saving])

    const remove = useCallback(async () => {
        if (!circle || saving) return
        if (!confirm('Are you sure you want to delete this circle?')) {
            return
        }
        setSaving(true)
        try {
            await circleAPI.delete({ id: circle.id })
            close()
        } finally {
            setSaving(false)
        }
    }, [circle, close, saving])

    const removeUser = useCallback(
        async (userID: number) => {
            if (!circle || removingUserID !== null) return
            setRemovingUserID(userID)
            try {
                await circleAPI.removeUser(circle.id, userID)
            } finally {
                setRemovingUserID(null)
            }
        },
        [circle, removingUserID],
    )

    const addUser = useCallback(async () => {
        if (!circle || addingUser || user.trim() === '') return
        setAddingUser(true)
        try {
            await circleAPI.addUser(circle.id, user.trim())
            setUser('')
        } finally {
            setAddingUser(false)
        }
    }, [addingUser, circle, user])

    if (err) {
        return (
            <Modal title={err.message}>
                <ErrorFetchError err={err} />
            </Modal>
        )
    }

    const dataListID = `circle-friend-usernames-${circle?.id}`

    return (
        <Modal title='Edit circle'>
            <Form onSubmit={save}>
                <Input
                    title='Name'
                    value={name}
                    onInput={setName}
                    name='name'
                />
                <ModalActions>
                    {saving && <Spinner />}
                    <button
                        type='submit'
                        disabled={saving || name.trim() === ''}
                    >
                        Save
                    </button>
                </ModalActions>
            </Form>
            <section>
                <h3>Members</h3>
                <Form onSubmit={addUser} class={styles.addPerson}>
                    <Input
                        title='Username or email'
                        type='text'
                        value={user}
                        onInput={setUser}
                        autoComplete='off'
                        list={dataListID}
                    />
                    <datalist id={dataListID}>
                        {friends
                            ?.filter(
                                friend =>
                                    !circle?.user_circles.some(
                                        member => member.user.id === friend.id,
                                    ),
                            )
                            .map(friend => (
                                <option
                                    key={friend.id}
                                    value={friend.username}
                                    label={friend.name}
                                />
                            ))}
                    </datalist>
                    <button
                        class='plain'
                        type='submit'
                        disabled={addingUser || user.trim() === ''}
                        aria-label='Add person to circle'
                    >
                        {addingUser ? <Spinner /> : <UserPlus />}
                    </button>
                </Form>
                <ul>
                    {circle?.user_circles.map(({ user }) => (
                        <li key={user.id}>
                            {user.name}{' '}
                            {removingUserID === user.id && <Spinner />}
                            <button
                                class='plain'
                                type='button'
                                onClick={bind(removeUser, user.id)}
                                disabled={
                                    removingUserID !== null ||
                                    user.id === currentUser?.id
                                }
                                aria-label={`Remove ${user.name}`}
                            >
                                <XCircle size='1em' />
                            </button>
                        </li>
                    ))}
                </ul>
            </section>
            <ModalActions>
                {saving && <Spinner />}
                <button
                    class='danger-hover'
                    type='button'
                    onClick={remove}
                    disabled={saving}
                >
                    Delete
                </button>
            </ModalActions>
        </Modal>
    )
}
