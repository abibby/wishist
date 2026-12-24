import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { apiFetch } from './internal'
import { FetchError } from './fetch-error'
import { Event, EventTarget } from '../events'
import { EntityTable, IDType } from 'dexie'
import { useUser } from '../auth'
import { showGlobalSpinner } from '../components/spinner'
import { sleep } from '../utils'

class ModelEvent<T> extends Event {
    constructor(
        type: string,
        public readonly models: T[],
        public readonly filters?: Partial<T>,
    ) {
        super(type)
    }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function idsMatch(a: any, b: any, pkey: string): boolean {
    return pkey in a && pkey in b && a[pkey] === b[pkey]
}

function match<T extends Record<string, unknown>>(
    model: T,
    filter?: Partial<T>,
): boolean {
    if (filter === undefined) {
        return true
    }
    for (const [key, value] of Object.entries(filter)) {
        if (model[key] !== value) {
            return false
        }
    }
    return true
}

function firstOrAll<T>(v: T[]): T | T[] {
    if (v.length === 1) {
        return v[0]
    }
    return v
}

type UseListStatus = 'loading' | 'cache' | 'network'

export type NoArgs = { __no_args__: symbol }
export function buildRestModel<
    T extends Record<string, unknown>,
    K extends keyof T & string,
    TListRequest extends Partial<T> | NoArgs = NoArgs,
    TCreateRequest = T extends { id: unknown } ? Omit<T, 'id'> : T,
    TUpdateRequest = T,
    TDeleteRequest = T extends { id: unknown } ? Pick<T, 'id'> : T,
>(url: string, pkey: K, table: EntityTable<T, K>) {
    const buss = new EventTarget<Record<string, ModelEvent<T>>>()

    function filteredItems(filters: Partial<T>) {
        console.log(
            'cache',
            table.name,
            firstOrAll(Object.keys(filters)),
            firstOrAll(Object.values(filters)),
        )

        return table
            .where(firstOrAll(Object.keys(filters)))
            .equals(firstOrAll(Object.values(filters)))
    }

    async function put(e: ModelEvent<T>): Promise<void> {
        await Promise.all([
            (async () => {
                if (e.filters) {
                    const networkIDs = new Set(e.models.map(m => m[pkey]))
                    const items = await filteredItems(e.filters)
                        .filter(item => !networkIDs.has(item[pkey]))
                        .toArray()

                    table.bulkDelete(items.map(m => m[pkey] as IDType<T, K>))
                }
            })(),
            table.bulkPut(e.models),
        ])
    }
    async function remove(e: ModelEvent<T>): Promise<void> {
        await table.bulkDelete(e.models.map(m => m[pkey] as IDType<T, K>))
    }

    buss.addEventListener('update', put)
    buss.addEventListener('create', put)
    buss.addEventListener('delete', remove)

    return {
        useFirst(
            ...request: TListRequest extends NoArgs
                ? []
                : [request: TListRequest]
        ): [T | undefined, FetchError | undefined, UseListStatus] {
            const [models, fetchError, status] = this.useList(...request)
            if (status === 'network' && models && models.length === 0) {
                return [
                    undefined,
                    new FetchError('404 Not Found', 404, {
                        error: 'Not Found',
                        status: 404,
                    }),
                    status,
                ]
            }
            return [models?.[0], fetchError, status]
        },
        useList(
            ...request: TListRequest extends NoArgs
                ? []
                : [request: TListRequest]
        ): [T[] | undefined, FetchError | undefined, UseListStatus] {
            const req = useMemo(() => {
                return request
                // eslint-disable-next-line react-hooks/exhaustive-deps
            }, [JSON.stringify(request)])

            const [user, userLoading] = useUser()

            const matchRef = useRef<(model: T) => boolean>(() => false)
            const fetchNetworkRef = useRef<() => Promise<void>>(() =>
                Promise.resolve(),
            )
            const [result, setResult] = useState<
                [T[] | undefined, FetchError | undefined, UseListStatus]
            >([undefined, undefined, 'loading'])

            const fetchNetwork = useCallback(async () => {
                try {
                    // await sleep(1000)
                    const models = await this.list(...req)
                    setResult([models, undefined, 'network'])
                } catch (e) {
                    if (e instanceof FetchError) {
                        setResult(([value, err, status]) => {
                            if (value !== undefined) {
                                return [value, err, status]
                            }
                            return [undefined, e, 'network']
                        })
                    } else {
                        throw e
                    }
                }
            }, [req])
            const fetchCache = useCallback(async () => {
                const filters = req[0]
                let models: T[]
                if (filters) {
                    models = await filteredItems(filters).toArray()
                } else {
                    models = await table.toArray()
                }
                setResult(([value, err, status]) => {
                    if (value !== undefined && status === 'network') {
                        return [value, err, status]
                    }
                    return [models, undefined, 'cache']
                })
            }, [req])

            useEffect(() => {
                if (userLoading) {
                    return
                }
                const filters = req[0]
                matchRef.current = (model: T) => match(model, filters)
                fetchNetworkRef.current = fetchNetwork
                setResult([undefined, undefined, 'loading'])

                // Network fetch
                fetchNetwork()

                // Cache fetch
                fetchCache()
            }, [fetchCache, fetchNetwork, req, user?.id, userLoading])

            useEffect(() => {
                const create = (e: ModelEvent<T>) => {
                    setResult(([models, err, state]) => [
                        models?.concat(e.models.filter(matchRef.current)),
                        err,
                        state,
                    ])
                }
                const update = (e: ModelEvent<T>) => {
                    setResult(([models, err, state]) => [
                        models?.map(model => {
                            for (const newModel of e.models) {
                                if (idsMatch(model, newModel, pkey)) {
                                    return newModel
                                }
                            }
                            return model
                        }),
                        err,
                        state,
                    ])
                }
                const del = (e: ModelEvent<T>) => {
                    setResult(([models, err, state]) => [
                        models?.filter(r => {
                            for (const model of e.models) {
                                if (idsMatch(r, model, pkey)) {
                                    return false
                                }
                            }
                            return true
                        }),
                        err,
                        state,
                    ])
                    setTimeout(() => {
                        fetchNetworkRef.current()
                    }, 10)
                }
                buss.addEventListener('create', create)
                buss.addEventListener('update', update)
                buss.addEventListener('delete', del)
                return () => {
                    buss.removeEventListener('create', create)
                    buss.removeEventListener('update', update)
                    buss.removeEventListener('delete', del)
                }
            }, [])
            const loading = result[2] === 'loading'
            useEffect(() => {
                if (!loading) {
                    return
                }
                const hide = showGlobalSpinner()
                return () => sleep(1000).then(hide)
            }, [loading])
            return result
        },
        async list(
            ...request: TListRequest extends NoArgs ? [] : [TListRequest]
        ): Promise<T[]> {
            const models = await apiFetch<T[]>(url, request[0] ?? null)
            buss.dispatchEvent(new ModelEvent('update', models, request[0]))

            return models
        },
        async view(id: IDType<T, K>): Promise<T> {
            const model = await apiFetch<T>(`${url}/${id}`)
            buss.dispatchEvent(new ModelEvent('update', [model]))
            return model
        },
        async create(request: TCreateRequest): Promise<T> {
            const model = await apiFetch<T>(url, null, {
                method: 'POST',
                body: JSON.stringify(request),
            })
            buss.dispatchEvent(new ModelEvent('create', [model]))
            return model
        },
        async update(request: TUpdateRequest): Promise<T> {
            const model = await apiFetch<T>(url, null, {
                method: 'PUT',
                body: JSON.stringify(request),
            })
            buss.dispatchEvent(new ModelEvent('update', [model]))
            return model
        },
        softUpdate(model: T): T {
            buss.dispatchEvent(new ModelEvent('update', [model]))
            return model
        },
        async delete(request: TDeleteRequest): Promise<T> {
            buss.dispatchEvent(new ModelEvent('delete', [request]))
            return apiFetch(url, null, {
                method: 'DELETE',
                body: JSON.stringify(request),
            })
        },
    }
}
