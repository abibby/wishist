import { Fragment, h } from 'preact'
import { useEffect } from 'preact/hooks'
import { itemAPI } from '../api'
import { useLocation } from 'preact-iso'
import { useUser } from '../auth'

export function Share() {
    const { route } = useLocation()
    const [user] = useUser()
    useEffect(() => {
        if (!user?.username) {
            return
        }
        const u = new URL(location.href)
        let title = u.searchParams.get('title') ?? ''
        let url = u.searchParams.get('url') ?? ''
        let text = u.searchParams.get('text') ?? ''
        if (!url && /^https?:\/\//.test(text)) {
            url = text
            text = ''
        }
        if (!title) {
            title = url
            url = ''
        }
        itemAPI
            .create({
                url: url,
                name: title,
                description: text,
                price: null,
                order: 0,
            })
            .then(() => {
                route(`/list/${user?.username}`, true)
            })
    }, [route, user?.username])
    return <Fragment />
}
