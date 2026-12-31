import { h } from 'preact'
import { useCallback, useState } from 'preact/hooks'
import { useRoute } from 'preact-iso'
import { circleAPI } from '../../api'
import { Input } from '../form/input'
import { Modal, ModalActions, useCloseModal } from '../modal'
import { Spinner } from '../spinner'
import { Form } from '../form/form'

export function CircleAddUserModal() {
    const { params } = useRoute()
    const close = useCloseModal()
    const [user, setUser] = useState('')
    const [saving, setSaving] = useState(false)

    const submit = useCallback(async () => {
        if (saving) return
        setSaving(true)
        try {
            await circleAPI.addUser(Number(params.id), user.trim())
            close()
        } finally {
            setSaving(false)
        }
    }, [close, params.id, saving, user])

    return (
        <Modal title='Add person to circle'>
            <Form onSubmit={submit}>
                <Input
                    title='Username or email'
                    type='text'
                    value={user}
                    onInput={setUser}
                    autoComplete='username'
                />
                <ModalActions>
                    {saving && <Spinner />}
                    <button
                        type='submit'
                        disabled={saving || user.trim() === ''}
                    >
                        Add
                    </button>
                </ModalActions>
            </Form>
        </Modal>
    )
}
