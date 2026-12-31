import { bindValue } from '@abibby/bind'
import { h } from 'preact'
import { FormComponent, FormComponentProps } from './form-component'
import styles from './form-component.module.css'

export type InputType = 'text' | 'number' | 'password' | 'email'

export interface InputProps extends FormComponentProps {
    type?: InputType
    value: string
    autoCapitalize?: boolean
    autoComplete?: string
    list?: string
    onInput: (value: string, event: Event) => void
}

export function Input(props: InputProps) {
    const inputType = props.type ?? 'text'
    const inputProps = {
        class: styles.element,
        value: props.value,
        name: props.name,
        onInput: bindValue(props.onInput),
        autoCapitalize: (props.autoCapitalize ?? true)
            ? undefined
            : ('none' as const),
        autoComplete: props.autoComplete,
        tabIndex: props.tabIndex,
    }
    const input = (() => {
        switch (inputType) {
            case 'text':
                return <input {...inputProps} type='text' list={props.list} />
            case 'number':
                return <input {...inputProps} type='number' />
            case 'email':
                return <input {...inputProps} type='email' />
            case 'password':
                return <input {...inputProps} type='password' />
        }
    })()
    return (
        <FormComponent {...props}>
            {input}
        </FormComponent>
    )
}
