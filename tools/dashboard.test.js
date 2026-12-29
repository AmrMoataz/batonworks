import assert from 'node:assert/strict'
import { test } from 'node:test'
import { person } from './dashboard.js'
import { whyNot } from './who.js'

const ann = { login: 'ann', name: 'Ann' }
const out = whyNot({ status: 4, stderr: 'To get started with GitHub CLI, please run:  gh auth login' })
const setup = (signedIn, more) => {
  const did = { logins: 0 }
  return { did, ask: () => { if (!signedIn && !did.logins) throw out; return ann }, login: () => { did.logins++ }, there: true, ...more }
}

test('somebody who is not signed in signs in first, and then goes on', () => {
  const a = setup(false); assert.equal(person(a), ann); assert.equal(a.did.logins, 1)
  const b = setup(true); assert.equal(person(b), ann); assert.equal(b.did.logins, 0)
  const c = setup(true, { again: true }); assert.equal(person(c), ann); assert.equal(c.did.logins, 1)
})

test('it does not wait for a sign-in when nobody is there, or when that is not the problem', () => {
  const a = setup(false, { there: false }); assert.throws(() => person(a), /gh auth login/); assert.equal(a.did.logins, 0)
  const offline = whyNot({ status: 1, stderr: 'error connecting to api.github.com' })
  const b = setup(true, { ask: () => { throw offline } }); assert.throws(() => person(b), /Are you online/); assert.equal(b.did.logins, 0)
})

test('it says what is wrong', () => {
  assert.equal(whyNot({ status: 1, stderr: 'gh: Bad credentials (HTTP 401)' }).signIn, true)
  const none = whyNot({ code: 'ENOENT', message: 'spawnSync gh ENOENT' })
  assert.match(none.message, /not on this computer yet/); assert.equal(none.signIn, undefined); assert.equal(none.refused, true)
})
