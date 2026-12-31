// Run with `npm run test:rules` (needs Java 21+); talks to the emulator over REST.
import assert from "node:assert/strict"
import { before, test } from "node:test"

const PROJECT = "demo-fortamazing"
const ROOT = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${PROJECT}/databases/(default)/documents`

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url")
const tokenFor = (uid) =>
  `${b64({ alg: "none", typ: "JWT" })}.${b64({
    sub: uid,
    user_id: uid,
    aud: PROJECT,
    iss: `https://securetoken.google.com/${PROJECT}`,
    iat: 0,
    exp: 4102444800,
    firebase: { sign_in_provider: "password", identities: {} },
  })}.`

const encode = (v) =>
  typeof v === "string"
    ? { stringValue: v }
    : typeof v === "boolean"
      ? { booleanValue: v }
      : { mapValue: { fields: fieldsOf(v) } }
const fieldsOf = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, encode(v)]))

// `as`: a uid, null for signed out, or "owner" for the emulator's rules bypass.
async function call(method, path, as, data) {
  const headers = { "Content-Type": "application/json" }
  if (as) headers.Authorization = `Bearer ${as === "owner" ? as : tokenFor(as)}`
  const body = data && JSON.stringify({ fields: fieldsOf(data) })
  const res = await fetch(`${ROOT}/${path}`, { method, headers, body })
  await res.text()
  return res.status
}
const read = (path, as) => call("GET", path, as)
const write = (path, as, data) => call("PATCH", path, as, data)
const seed = async (path, data) => assert.equal(await write(path, "owner", data), 200)

const hike = (extra) => ({ title: "t", createdAt: "now", owner: { uid: "ann" }, ...extra })
const owned = (extra) => ({ title: "t", ownerId: "ann", privacy: "private", ...extra })

before(async () => {
  await seed("users/ann", { username: "ann", role: "user" })
  await seed("users/boss", { username: "boss", role: "social-admin" })
  await seed("users/ann/hikes/private", hike({ public: false }))
  await seed("users/ann/hikes/public", hike({ public: true }))
  for (const c of ["activities", "adventures", "gear"]) await seed(`users/ann/${c}/x`, owned())
  await seed("users/ann/activities/public", owned({ privacy: "public" }))
  await seed("users/ann/dates/2026-01-01/meals/m", { name: "oats" })
})

test("legacy hikes are listable by their owner only", async () => {
  assert.equal(await read("users/ann/hikes", null), 403)
  assert.equal(await read("users/ann/hikes", "bob"), 403)
  assert.equal(await read("users/ann/hikes", "ann"), 200)
  assert.equal(await read("users/ann/hikes/private", "bob"), 403)
  assert.equal(await read("users/ann/hikes/public", null), 200)
  assert.equal(await write("users/ann/hikes/new", "ann", hike()), 200)
  assert.equal(await write("users/ann/hikes/new", "ann", hike({ title: "u" })), 200)
  assert.equal(await write("users/ann/hikes/new", "ann", hike({ owner: { uid: "bob" } })), 403)
})

test("users cannot change their own role", async () => {
  assert.equal(await write("users/new", "new", { role: "social-admin" }), 403)
  assert.equal(await write("users/new", "new", { role: "user" }), 200)
  assert.equal(await write("users/ann", "ann", { username: "ann", role: "social-admin" }), 403)
  assert.equal(await write("users/ann", "ann", { username: "ann2", role: "user" }), 200)
  assert.equal(await write("users/boss", "boss", { username: "b", role: "social-admin" }), 200)
  assert.equal(await write("users/ann", "bob", { username: "x", role: "user" }), 403)
})

test("activities, adventures and gear stay in their owner's folder", async () => {
  for (const c of ["activities", "adventures", "gear"]) {
    const doc = `users/ann/${c}/x`
    assert.equal(await read(doc, "bob"), 403, c)
    assert.equal(await read(`users/ann/${c}`, "bob"), 403, c)
    assert.equal(await read(`users/ann/${c}`, "ann"), 200, c)
    assert.equal(await write(`users/ann/${c}/planted`, "bob", owned({ ownerId: "bob" })), 403, c)
    assert.equal(await write(`users/ann/${c}/mine`, "ann", owned()), 200, c)
    assert.equal(await write(doc, "ann", owned({ title: "u" })), 200, c)
    assert.equal(await write(doc, "ann", owned({ ownerId: "bob" })), 403, c)
    assert.equal(await call("DELETE", doc, "bob"), 403, c)
  }
  assert.equal(await read("users/ann/activities/public", null), 200)
  // Mobile falls back to legacy hikes when the activity is missing, so this must not be a 403.
  assert.equal(await read("users/ann/activities/missing", "ann"), 404)
})

test("meals are private to their owner", async () => {
  const meals = "users/ann/dates/2026-01-01/meals"
  assert.equal(await read(meals, "ann"), 200)
  assert.equal(await write(`${meals}/n`, "ann", { name: "tea" }), 200)
  assert.equal(await read(meals, "bob"), 403)
  assert.equal(await write(`${meals}/n`, "bob", { name: "x" }), 403)
})
