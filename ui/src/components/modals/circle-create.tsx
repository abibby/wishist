import { h } from 'preact'
import { useCallback, useState } from 'preact/hooks'
import { circleAPI } from '../../api'
import { Form } from '../form/form'
import { Input } from '../form/input'
import { Modal, ModalActions, useCloseModal } from '../modal'
import { Spinner } from '../spinner'

export function CircleCreateModal() {
    const close = useCloseModal()
    const [name, setName] = useState('')
    const [saving, setSaving] = useState(false)

    const create = useCallback(async () => {
        if (saving || name.trim() === '') return
        setSaving(true)
        try {
            await circleAPI.create({ name: name.trim() })
            close()
        } finally {
            setSaving(false)
        }
    }, [close, name, saving])

    return (
        <Modal title='Create circle'>
            <Form onSubmit={create}>
                <Input title='Name' name='name' value={name} onInput={setName} />
                <ModalActions>
                    {saving && <Spinner />}
                    <button type='submit' disabled={saving || name.trim() === ''}>
                        Create
                    </button>
                </ModalActions>
            </Form>
        </Modal>
    )
}
