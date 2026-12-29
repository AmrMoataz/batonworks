// The test keys of the services a product uses. The agents may use them, but nobody may read them back from GitHub.
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

export const readKeys = (text) => parseEnv(text ?? '')
// Short values, like "true" or "8080", are settings and not secrets.
export const secretsOf = (...values) => values.filter((v) => v?.length >= 8)
export const leaksIn = (paths, secrets) => paths.filter((p) => existsSync(p) && secrets.some((v) => readFileSync(p).includes(v)))
export const withoutKeys = (text, secrets) => secrets.reduce((t, s) => t.replaceAll(s, '(a key)'), text)
// The names in .env.example that the owner has not given yet.
export const missingKeys = (keys) => (existsSync('.env.example') ? Object.keys(parseEnv(readFileSync('.env.example', 'utf8'))).filter((k) => !(k in keys)) : [])
