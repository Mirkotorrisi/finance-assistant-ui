import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  initials,
  inviteRequired,
  isPublicPath,
  isValidEmail,
  loginUrl,
  modeFromStatus,
  needsLogin,
  passwordProblem,
  redirectTarget,
} from './auth.ts'

const user = { id: 'u1', email: 'mario.rossi@example.com', display_name: 'Mario Rossi', is_admin: false, created_at: '' }

test('an API without /api/auth/status (404) or saying off means auth off', () => {
  assert.equal(modeFromStatus(null, 404), 'off')
  assert.equal(modeFromStatus({ mode: 'off', registration: 'open', has_users: false }), 'off')
  assert.equal(modeFromStatus({ mode: 'on', registration: 'invite', has_users: true }), 'on')
  assert.equal(modeFromStatus(undefined, 500), 'off')
})

test('login is needed only with auth on, no user and outside the login flow', () => {
  assert.equal(needsLogin('off', null, '/chat'), false)
  assert.equal(needsLogin('on', null, '/chat'), true)
  assert.equal(needsLogin('on', null, '/login'), false)
  assert.equal(needsLogin('on', null, '/register'), false)
  assert.equal(needsLogin('on', user, '/chat'), false)
})

test('public paths', () => {
  assert.equal(isPublicPath('/login'), true)
  assert.equal(isPublicPath('/register'), true)
  assert.equal(isPublicPath('/account'), false)
  assert.equal(isPublicPath('/loginx'), false)
})

test('the login url remembers where the visitor was', () => {
  assert.equal(loginUrl('/dashboard'), '/login?next=%2Fdashboard')
  assert.equal(loginUrl('/chat', '?session=abc'), '/login?next=%2Fchat%3Fsession%3Dabc')
  assert.equal(loginUrl('/'), '/login')
  assert.equal(loginUrl('/login'), '/login')
})

test('after login only same-site paths are followed', () => {
  assert.equal(redirectTarget('/dashboard'), '/dashboard')
  assert.equal(redirectTarget('/chat?session=1'), '/chat?session=1')
  assert.equal(redirectTarget(null), '/chat')
  assert.equal(redirectTarget('https://evil.example'), '/chat')
  assert.equal(redirectTarget('//evil.example'), '/chat')
  assert.equal(redirectTarget('/login'), '/chat')
})

test('an invite is required once the first user exists', () => {
  assert.equal(inviteRequired({ mode: 'on', registration: 'open', has_users: false }), false)
  assert.equal(inviteRequired({ mode: 'on', registration: 'invite', has_users: true }), true)
  assert.equal(inviteRequired(null), true)
})

test('password rules: at least 10 characters, confirmation must match', () => {
  assert.equal(passwordProblem('short'), 'too_short')
  assert.equal(passwordProblem('longenough1', 'different1'), 'mismatch')
  assert.equal(passwordProblem('longenough1', 'longenough1'), null)
  assert.equal(passwordProblem('longenough1'), null)
})

test('email shape', () => {
  assert.equal(isValidEmail('a@b.co'), true)
  assert.equal(isValidEmail('nope'), false)
  assert.equal(isValidEmail(' a@b.co '), true)
})

test('initials from the name, else from the email', () => {
  assert.equal(initials(user), 'MR')
  assert.equal(initials({ ...user, display_name: 'Mario' }), 'MA')
  assert.equal(initials({ ...user, display_name: null }), 'MA')
})
