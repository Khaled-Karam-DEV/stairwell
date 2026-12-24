// Runs the real migration on Postgres in memory.
import { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { before, test } from 'node:test'
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
const pg = await PGlite.create()
const id = (n) => `00000000-0000-0000-0000-00000000000${n}`
const [nell, ines, dev, rosa, idris, stranger, other] = [1, 2, 3, 4, 5, 6, 7].map(id)
const as = (uid, sql, params = []) => pg.transaction(async (tx) => {
  await tx.query(`select set_config('request.jwt.claims', $1, true)`, [uid ? JSON.stringify({ sub: uid }) : ''])
  await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`)
  return (await tx.query(sql, params)).rows
})
const no = (p, why) => assert.rejects(p, (e) => (assert.match(e.message, why instanceof RegExp ? why : new RegExp(`^${why}$`)), true))
const val = async (uid, sql, params) => Object.values((await as(uid, sql, params))[0])[0]
const link = (w) => val(nell, 'select make_link($1, $2)', w)
const soon = (h) => new Date(Date.now() + h * 36e5).toISOString()
before(async () => {
  for (const f of ['auth_stub.sql', '../migrations/20261224000000_init.sql', '../seed.sql']) await pg.exec(read(f))
  for (const u of [nell, ines, dev, rosa, idris, stranger, other]) await pg.query('insert into auth.users values ($1)', [u])
  await as(nell, `select join_house('landlord-first-link')`)
  for (const [u, w] of [[ines, ['3B', null]], [dev, ['2B', null]], [rosa, [null, 'rosa']], [idris, [null, 'idris']]]) await as(u, 'select join_house($1)', [await link(w)])
})
let hour = 1
const repair = async (thing, steps = 9, who = 'rosa') => {
  const job = await val(ines, 'select report($1, $2)', [thing, ' note ']); if (steps < 1) return { job }
  const visit = await val(nell, 'select send($1, $2, $3, 8500)', [job, who, soon(hour++)]); if (steps < 2) return { job, visit }
  await as(who === 'rosa' ? rosa : idris, 'select arrive($1)', [visit]); await as(who === 'rosa' ? rosa : idris, 'select finish($1)', [visit]); if (steps < 3) return { job, visit }
  await as(ines, 'select answer($1, true, null)', [visit]); return { job, visit }
}
const clear = () => pg.exec('delete from visits; delete from jobs')
const row = async (t, i) => (await pg.query(`select * from ${t} where id = $1`, [i])).rows[0]

test('a repair goes all the way, and is paid once', async () => {
  const { job, visit } = await repair('water')
  assert.ok((await row('jobs', job)).closed_at); await as(nell, 'select pay($1)', [visit]); const p = (await row('visits', visit)).paid_at
  await as(nell, 'select pay($1)', [visit]); assert.deepEqual((await row('visits', visit)).paid_at, p); await clear()
})
test('nothing is paid before the tenant says yes, even by the database owner', async () => {
  const { job, visit } = await repair('water', 2)
  await no(as(nell, 'select pay($1)', [visit]), 'not-fixed')
  await no(pg.query('update visits set paid_at = now() where id = $1', [visit]), /paid_only_when_fixed/)
  await no(pg.query('update jobs set closed_at = now() where id = $1', [job]), 'not-fixed')
  await no(pg.query(`update visits set answer = 'yes', answered_at = now(), answered_by = $2 where id = $1`, [visit, nell]), 'not-yours'); await clear()
})
test('a paid price can’t be changed afterwards', async () => {
  const { visit } = await repair('water'); await as(nell, 'select pay($1)', [visit])
  await no(pg.query('update visits set price = 1 where id = $1', [visit]), 'taken'); await clear()
})
test('no opens it again, and the first visit is never paid', async () => {
  const { job, visit } = await repair('water', 2)
  await as(ines, `select answer($1, false, 'Still wet')`, [visit]); await as(ines, 'select answer($1, false, null)', [visit])
  assert.equal((await row('visits', visit)).said, 'Still wet'); await no(as(ines, 'select answer($1, true, null)', [visit]), 'taken'); await no(as(nell, 'select pay($1)', [visit]), 'not-fixed')
  await as(nell, 'select send($1, $2, $3, 0)', [job, 'rosa', soon(hour++)]); await clear()
})
test('only the tenant of that flat answers', async () => {
  const { visit } = await repair('water', 2)
  await no(as(dev, 'select answer($1, true, null)', [visit]), 'gone'); for (const u of [nell, rosa, stranger]) await no(as(u, 'select answer($1, true, null)', [visit]), 'not-yours'); await clear()
})
test('an answer needs a finished visit', async () => { const { visit } = await repair('water', 1); await no(as(ines, 'select answer($1, true, null)', [visit]), 'not-fixed'); await clear() })
test('the same thing can’t be reported twice, until it’s closed', async () => { await repair('water', 0); await no(as(ines, `select report('water', '')`), 'already'); await clear(); await repair('water'); await repair('water', 0); await clear() })
test('one person per job, one job per person at a time', async () => {
  const a = await repair('water', 0), b = await repair('heating', 0), t = soon(40)
  await as(nell, 'select send($1, $2, $3, 1)', [a.job, 'rosa', t]); await no(as(nell, 'select send($1, $2, $3, 1)', [a.job, 'idris', soon(41)]), 'taken'); await no(as(nell, 'select send($1, $2, $3, 1)', [b.job, 'rosa', t]), 'busy'); await clear()
})
test('no visits in the past, no negative prices, no unknown fixers', async () => {
  const { job } = await repair('water', 0)
  await no(as(nell, 'select send($1, $2, $3, 1)', [job, 'rosa', soon(-1)]), 'past'); await no(as(nell, 'select send($1, $2, $3, -1)', [job, 'rosa', soon(1)]), /check/); await no(as(nell, 'select send($1, $2, $3, 1)', [job, 'nobody', soon(1)]), /foreign key/); await clear()
})
test('a fixer can only touch their own visits', async () => { const { visit } = await repair('water', 1); for (const f of ['arrive', 'finish']) await no(as(idris, `select ${f}($1)`, [visit]), 'gone'); await clear() })
test('tapping twice keeps the first time', async () => { const { visit } = await repair('water', 2); const a = await row('visits', visit); await as(rosa, 'select finish($1)', [visit]); assert.deepEqual((await row('visits', visit)).done_at, a.done_at); await clear() })
test('who sees what', async () => {
  await repair('water', 1); const n = async (u, t) => (await as(u, `select * from ${t}`)).length
  assert.equal(await n(nell, 'jobs'), 1); assert.equal(await n(ines, 'jobs'), 1); assert.equal(await n(rosa, 'jobs'), 1); assert.equal(await n(rosa, 'flats'), 1)
  for (const u of [dev, idris, stranger]) { assert.equal(await n(u, 'jobs'), 0); assert.equal(await n(u, 'visits'), 0) }
  assert.equal(await n(ines, 'flats'), 1); assert.equal(await n(nell, 'flats'), 8); assert.equal(await n(stranger, 'houses'), 0); await clear()
})
test('tables can’t be written to, and strangers can’t read or run anything', async () => {
  for (const t of ['houses', 'flats', 'fixers', 'members', 'links', 'jobs', 'visits']) { await no(as(ines, `delete from ${t}`), /permission denied/); await no(as(nell, `update ${t} set house_id = null`), /permission denied|does not exist/); await no(as(null, `select * from ${t}`), /permission denied/) }
  await no(as(nell, 'select * from links'), /permission denied/); await no(as(null, `select report('water', '')`), /permission denied/); await no(as(nell, `select fingerprint('x')`), /permission denied/); await no(as(nell, `select must_be('landlord')`), /permission denied/)
})
test('links work once, and a new one switches the old phone off', async () => {
  const code = await link(['1A', null]); await as(stranger, 'select join_house($1)', [code]); await no(as(other, 'select join_house($1)', [code]), 'not-yours')
  assert.equal((await as(stranger, 'select * from flats')).length, 1); const next = await link(['1A', null]); assert.equal((await as(stranger, 'select * from flats')).length, 0)
  await as(other, 'select join_house($1)', [next]); await no(as(stranger, `select join_house('guess')`), 'not-yours'); await no(as(ines, `select make_link('3B', null)`), 'not-yours'); await no(link(['9Z', null]), 'gone')
})
test('another landlord sees and changes nothing here', async () => {
  const { job, visit } = await repair('water'); await pg.query(`with h as (insert into houses (name, landlord_name) values ('Elsewhere', 'X') returning id) insert into links (hash, house_id, role) select fingerprint('b'), id, 'landlord' from h`)
  await as(other, `select join_house('b')`); assert.equal((await as(other, 'select * from jobs')).length, 0); await no(as(other, 'select pay($1)', [visit]), 'gone'); await no(as(other, 'select send($1, $2, $3, 1)', [job, 'rosa', soon(1)]), 'gone'); await clear()
})
test('every table has row security', async () => { const { rows } = await pg.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`); assert.deepEqual(rows, []) })
