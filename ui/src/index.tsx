import './error'

import { h, render } from 'preact'
import { Router, Route, LocationProvider, ErrorBoundary } from 'preact-iso'
import { DefaultModal, ModalController } from './components/modal'
import { Default } from './layouts/default'
import './main.css'
import { CreateUser } from './pages/create-user'
import { Error404 } from './pages/error-404'
import { Home } from './pages/home'
import { List } from './pages/list'
import { ForgotPassword } from './pages/forgot-password'
import { ResetPassword } from './pages/reset-password'
import { AwaitingVerification } from './pages/awaiting-verification'
import { Account } from './pages/account'
import { FloatingInstallPrompt } from './components/install-prompt'
import { LoginModal } from './components/modals/login'
import { ChangePasswordModal } from './components/modals/change-password'
import { ItemEditModal } from './components/modals/item-edit'
import { ItemViewModal } from './components/modals/item-view'
import { CircleAddUserModal } from './components/modals/circle-add-user'
import { CircleEditModal } from './components/modals/circle-edit'
import { CircleCreateModal } from './components/modals/circle-create'
import { registerServiceWorker } from './register-sw'
import { InstallModal } from './components/modals/install'
import { GlobalSpinner } from './components/spinner'
import { Friends } from './pages/friends'
import { Share } from './pages/share'

function Routes() {
    return (
        <Router>
            <Route component={Home} path='/' />
            <Route component={ForgotPassword} path='/forgot-password' />
            <Route component={ResetPassword} path='/reset-password' />
            <Route
                component={AwaitingVerification}
                path='/awaiting-verification'
            />
            <Route component={CreateUser} path='/create-user' />
            <Route component={List} path='/list/:username' />
            <Route component={Account} path='/account' />
            <Route component={Friends} path='/friends' />
            <Route component={Share} path='/share' />
            <Route component={Error404} default />
        </Router>
    )
}
function Modals() {
    return (
        <Router>
            <Route component={LoginModal} path='/login' />
            <Route component={ChangePasswordModal} path='/change-password' />
            <Route component={ItemEditModal} path='/item/:id/edit' />
            <Route component={ItemViewModal} path='/item/:id' />
            <Route component={CircleAddUserModal} path='/circle/:id/add-user' />
            <Route component={CircleEditModal} path='/circle/:id/edit' />
            <Route component={CircleCreateModal} path='/circle/create' />
            <Route component={InstallModal} path='/install' />
            <Route component={DefaultModal} default />
        </Router>
    )
}

function Main() {
    return (
        <LocationProvider>
            <ErrorBoundary>
                <Default>
                    <GlobalSpinner />
                    <ModalController>
                        <Modals />
                    </ModalController>
                    <FloatingInstallPrompt />
                    <Routes />
                </Default>
            </ErrorBoundary>
        </LocationProvider>
    )
}

registerServiceWorker()

render(<Main />, document.getElementById('app')!)
