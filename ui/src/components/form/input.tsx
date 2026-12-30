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
    return (
        <FormComponent {...props}>
            <input
                class={styles.element}
                type={props.type}
                value={props.value}
                name={props.name}
                onInput={bindValue(props.onInput)}
                autoCapitalize={
                    (props.autoCapitalize ?? true) ? undefined : 'none'
                }
                autoComplete={props.autoComplete}
                list={props.list}
                tabIndex={props.tabIndex}
            />
        </FormComponent>
    )
}
