import assert from "node:assert/strict"
import { test } from "node:test"
import { deleteField, serverTimestamp, FieldValue } from "firebase/firestore"
import { omitUndefined, toUpdate } from "../src/lib/firestoreData"

test("omitUndefined drops blank fields but keeps timestamps and dates intact", () => {
  const createdAt = serverTimestamp()
  const date = new Date()
  const out = omitUndefined({ a: undefined, createdAt, date, list: [{ gearId: "g", weight: undefined }] })
  assert.deepEqual(Object.keys(out), ["createdAt", "date", "list"])
  assert.equal(out.createdAt, createdAt)
  assert.equal(out.date, date)
  assert.deepEqual(out.list, [{ gearId: "g" }])
})

test("toUpdate deletes cleared fields", () => {
  const out = toUpdate({ notes: undefined, packingList: [{ name: "tent", weight: undefined }] })
  assert.ok(out.notes instanceof FieldValue && out.notes.isEqual(deleteField()))
  assert.deepEqual(out.packingList, [{ name: "tent" }])
})
