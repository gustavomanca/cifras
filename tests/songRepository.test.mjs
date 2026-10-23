import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import Dexie from 'dexie'
import { build } from 'vite'

globalThis.crypto ??= webcrypto
globalThis.CustomEvent ??= class extends Event {
  constructor(type, options = {}) { super(type, options); this.detail = options.detail }
}

const bundle = await build({
  configFile: false, logLevel: 'silent',
  define: { 'import.meta.env.VITE_SUPABASE_URL': '""', 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '""' },
  build: { write: false, minify: false, lib: {
    entry: fileURLToPath(new URL('./fixtures/repository-entry.ts', import.meta.url)), formats: ['es'],
  } },
})
const output = Array.isArray(bundle) ? bundle[0].output : bundle.output
const { code } = output.find((file) => file.type === 'chunk' && file.isEntry)
const { CifraDatabase, createSongRepository, SupabaseSongGateway } = await import(
  `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
)

const draft = { title: 'Exemplo', artist: 'Artista', originalKey: 'Em', currentKey: 'Em', rhythm: 'Pop', tags: ['palco', 'pop'], content: '[Em]Texto', favorite: false }
const fields = { title: 'Exemplo', artist: 'Artista', original_key: 'Em', current_key: 'Em', bpm: null, rhythm: 'Pop', tags: ['palco', 'pop'], content: '[Em]Texto', favorite: false, play_count: 0 }

class FakeCloud {
  rows = new Map()
  revision = 0
  failList = false
  failAfterMigration = false
  listGate = null
  makeRow(owner, data) {
    const time = new Date(Date.UTC(2026, 0, 1) + this.revision++).toISOString()
    return { ...fields, id: crypto.randomUUID(), user_id: owner, created_at: time, updated_at: time, ...data }
  }
  async list(owner) {
    if (this.failList) throw new Error('offline')
    const snapshot = [...this.rows.values()].filter((row) => row.user_id === owner).map((row) => structuredClone(row))
    if (this.listGate) await this.listGate
    return snapshot
  }
  async insert(owner, data) {
    const row = this.makeRow(owner, data)
    this.rows.set(row.id, row)
    return row
  }
  async update(owner, id, patch, expected) {
    const row = this.rows.get(id)
    if (!row || row.user_id !== owner || row.updated_at !== expected) throw new Error('conflict')
    const updated = this.makeRow(owner, { ...row, ...patch, updated_at: new Date(Date.UTC(2026, 1, 1) + this.revision++).toISOString() })
    this.rows.set(id, updated)
    return updated
  }
  async remove(owner, id, expected) {
    const row = this.rows.get(id)
    if (!row || row.user_id !== owner || row.updated_at !== expected) throw new Error('conflict')
    this.rows.delete(id)
  }
  async insertMany(owner, rows) { for (const row of rows) await this.insert(owner, row) }
  async migrateMany(owner, rows) {
    for (const row of rows) if (!this.rows.has(row.id)) await this.insert(owner, row)
    if (this.failAfterMigration) throw new Error('response lost')
  }
}

function setup(t) {
  const database = new CifraDatabase(`cifra-test-${crypto.randomUUID()}`)
  const cloud = new FakeCloud()
  const repo = createSongRepository(database, cloud)
  t.after(() => database.delete())
  return { database, cloud, repo }
}

test('a atualização do banco mantém músicas cadastradas na versão anterior', async (t) => {
  const name = `cifra-legacy-${crypto.randomUUID()}`
  const legacy = new Dexie(name)
  legacy.version(1).stores({ songs: '++id, title, artist, originalKey, currentKey, rhythm, favorite, playCount, updatedAt, *tags' })
  await legacy.table('songs').add({ ...draft, playCount: 4, createdAt: new Date(), updatedAt: new Date() })
  legacy.close()
  const database = new CifraDatabase(name)
  t.after(() => database.delete())
  const repo = createSongRepository(database, null)
  const songs = await repo.getSongs()
  assert.equal(songs.length, 1)
  assert.equal(songs[0].title, 'Exemplo')
  assert.equal(songs[0].playCount, 4)
})

test('o modo local continua funcionando sem configuração do Supabase', async (t) => {
  const { database } = setup(t)
  const repo = createSongRepository(database, null)
  const id = await repo.saveSong(draft)
  await repo.updateSong(id, { favorite: true })
  assert.equal((await repo.getSongs())[0].favorite, true)
  await repo.deleteSong(id)
  assert.deepEqual(await repo.getSongs(), [])
})

test('cada conta vê e altera somente suas músicas, separadas das locais', async (t) => {
  const { repo } = setup(t)
  await repo.saveSong({ ...draft, title: 'Local' })
  const aliceId = await repo.saveSong({ ...draft, title: 'Alice' }, undefined, 'alice')
  await repo.saveSong({ ...draft, title: 'Bob' }, undefined, 'bob')
  assert.deepEqual((await repo.getSongs()).map((song) => song.title), ['Local'])
  assert.deepEqual((await repo.getSongs('alice')).map((song) => song.title), ['Alice'])
  assert.deepEqual((await repo.getSongs('bob')).map((song) => song.title), ['Bob'])
  await assert.rejects(repo.saveSong(draft, aliceId, 'bob'), /não encontrada/)
  await assert.rejects(repo.deleteSong(aliceId, 'bob'), /não encontrada/)
  await assert.rejects(repo.updateSong(aliceId, { favorite: true }, 'bob'), /não encontrada/)
})

test('falhas ao sincronizar preservam o cache e as músicas locais', async (t) => {
  const { repo, cloud } = setup(t)
  await repo.saveSong(draft)
  await repo.saveSong(draft, undefined, 'alice')
  cloud.failList = true
  await assert.rejects(repo.syncSongs('alice'), /offline/)
  assert.equal((await repo.getSongs('alice')).length, 1)
  assert.equal((await repo.getSongs()).length, 1)
})

test('exclusões remotas atualizam só o cache da conta correta', async (t) => {
  const { repo, cloud } = setup(t)
  await repo.saveSong(draft)
  await repo.saveSong(draft, undefined, 'alice')
  await repo.saveSong(draft, undefined, 'bob')
  for (const [id, row] of cloud.rows) if (row.user_id === 'alice') cloud.rows.delete(id)
  await repo.syncSongs('alice')
  assert.equal((await repo.getSongs('alice')).length, 0)
  assert.equal((await repo.getSongs('bob')).length, 1)
  assert.equal((await repo.getSongs()).length, 1)
})

test('a migração mantém os originais e não duplica uma segunda execução', async (t) => {
  const { repo, cloud } = setup(t)
  await repo.saveSong(draft)
  await repo.saveSong({ ...draft, title: 'Outra' })
  assert.equal(await repo.getMigrationCount('alice'), 2)
  assert.equal(await repo.migrateLocalSongs('alice'), 2)
  assert.equal(await repo.getMigrationCount('alice'), 0)
  assert.equal(await repo.migrateLocalSongs('alice'), 0)
  assert.equal((await repo.getSongs()).length, 2)
  assert.equal((await repo.getSongs('alice')).length, 2)
  assert.equal(cloud.rows.size, 2)
})

test('uma resposta perdida na migração não duplica nem sobrescreve a cópia remota', async (t) => {
  const { repo, cloud } = setup(t)
  await repo.saveSong(draft)
  cloud.failAfterMigration = true
  await assert.rejects(repo.migrateLocalSongs('alice'), /response lost/)
  assert.equal(cloud.rows.size, 1)
  const row = [...cloud.rows.values()][0]
  cloud.rows.set(row.id, { ...row, title: 'Editada em outro aparelho' })
  cloud.failAfterMigration = false
  await repo.migrateLocalSongs('alice')
  assert.equal(cloud.rows.size, 1)
  assert.equal((await repo.getSongs('alice'))[0].title, 'Editada em outro aparelho')
  assert.equal((await repo.getSongs())[0].title, draft.title)
})

test('uma edição antiga é recusada em vez de sobrescrever a versão de outro aparelho', async (t) => {
  const { repo, cloud } = setup(t)
  const id = await repo.saveSong(draft, undefined, 'alice')
  const old = (await repo.getSongs('alice'))[0]
  await cloud.update('alice', old.remoteId, { title: 'Remota' }, old.remoteUpdatedAt)
  await repo.syncSongs('alice')
  await assert.rejects(repo.saveSong({ ...draft, title: 'Antiga' }, id, 'alice', old.remoteUpdatedAt), /conflict/)
  assert.equal((await repo.getSongs('alice'))[0].title, 'Remota')
})

test('uma leitura lenta não apaga o resultado de um salvamento posterior', async (t) => {
  const { repo, cloud } = setup(t)
  const id = await repo.saveSong(draft, undefined, 'alice')
  let release
  cloud.listGate = new Promise((resolve) => { release = resolve })
  const refreshing = repo.syncSongs('alice')
  const saving = repo.saveSong({ ...draft, title: 'Nova versão' }, id, 'alice')
  release()
  await Promise.all([refreshing, saving])
  assert.equal((await repo.getSongs('alice'))[0].title, 'Nova versão')
})

test('backups importados não carregam os IDs nem a propriedade da conta original', async (t) => {
  const { repo } = setup(t)
  await repo.importSongs([{ ...draft, ownerId: 'bob', id: 99, remoteId: 'old', tags: ['pop', null, 1] }], 'alice')
  const [song] = await repo.getSongs('alice')
  assert.equal(song.ownerId, 'alice')
  assert.notEqual(song.id, 99)
  assert.notEqual(song.remoteId, 'old')
  assert.deepEqual(song.tags, ['pop'])
  assert.equal((await repo.getSongs('bob')).length, 0)
  assert.ok(song.createdAt instanceof Date)
})

test('o adaptador busca mais de uma página e filtra todas pela conta', async () => {
  const calls = []
  let page = 0
  const client = { from() {
    const call = { filters: [] }; calls.push(call)
    return {
      select() { return this }, eq(...args) { call.filters.push(args); return this },
      order(value) { call.order = value; return this }, limit(value) { call.limit = value; return this },
      gt(...args) { call.after = args; return this },
      then(resolve) {
        const data = page++ === 0 ? Array.from({ length: 500 }, (_, index) => ({ id: String(index).padStart(4, '0'), user_id: 'alice' })) : [{ id: '0500', user_id: 'alice' }]
        return Promise.resolve({ data, error: null }).then(resolve)
      },
    }
  } }
  const rows = await new SupabaseSongGateway(client).list('alice')
  assert.equal(rows.length, 501)
  assert.equal(calls.length, 2)
  for (const call of calls) assert.deepEqual(call.filters, [['user_id', 'alice']])
  assert.deepEqual(calls[1].after, ['id', '0499'])
})

test('o adaptador usa a versão e a conta na atualização e recusa conflitos', async () => {
  const filters = []
  const client = { from() { return {
    update() { return this }, eq(...args) { filters.push(args); return this }, select() { return this },
    async maybeSingle() { return { data: null, error: null } },
  } } }
  await assert.rejects(new SupabaseSongGateway(client).update('alice', 'song-id', { title: 'Novo' }, 'old-version'), /outro aparelho/)
  assert.deepEqual(filters, [['user_id', 'alice'], ['id', 'song-id'], ['updated_at', 'old-version']])
})
