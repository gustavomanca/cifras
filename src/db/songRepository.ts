import { db, type CifraDatabase } from './database'
import { SupabaseSongGateway, type CloudSongFields, type CloudSongGateway, type CloudSongInsert, type CloudSongRow } from './cloudSongGateway'
import { supabase } from '../lib/supabase'
import type { Song, SongDraft } from '../types/song'

function draftFields(draft: SongDraft): CloudSongFields {
  return {
    title: draft.title, artist: draft.artist, original_key: draft.originalKey, current_key: draft.currentKey,
    bpm: draft.bpm ?? null, rhythm: draft.rhythm, tags: [...draft.tags], content: draft.content,
    favorite: draft.favorite, play_count: draft.playCount ?? 0,
  }
}

function fromCloud(row: CloudSongRow, id?: number): Song {
  return {
    id, ownerId: row.user_id, remoteId: row.id, remoteUpdatedAt: row.updated_at,
    title: row.title, artist: row.artist, originalKey: row.original_key, currentKey: row.current_key,
    bpm: row.bpm ?? undefined, rhythm: row.rhythm, tags: row.tags, content: row.content,
    favorite: row.favorite, playCount: row.play_count, createdAt: new Date(row.created_at), updatedAt: new Date(row.updated_at),
  }
}

function cleanDraft(draft: SongDraft): SongDraft {
  // Não copia IDs nem metadados de contas recebidos por formulários ou backups.
  return {
    title: draft.title, artist: draft.artist, originalKey: draft.originalKey, currentKey: draft.currentKey,
    bpm: draft.bpm, rhythm: draft.rhythm, tags: [...draft.tags], content: draft.content,
    favorite: draft.favorite, playCount: draft.playCount ?? 0,
  }
}

function validDate(value: unknown): Date {
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? new Date() : date
}

function importedSongs(items: unknown[]): Song[] {
  return items.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.title === 'string' && typeof item.artist === 'string' && typeof item.content === 'string')
    .map((item) => ({
      title: item.title as string, artist: item.artist as string, content: item.content as string,
      originalKey: typeof item.originalKey === 'string' ? item.originalKey : '',
      currentKey: typeof item.currentKey === 'string' ? item.currentKey : typeof item.originalKey === 'string' ? item.originalKey : '',
      bpm: typeof item.bpm === 'number' && Number.isInteger(item.bpm) && item.bpm > 0 ? item.bpm : undefined,
      rhythm: typeof item.rhythm === 'string' ? item.rhythm : '',
      tags: Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === 'string') : [],
      favorite: Boolean(item.favorite),
      playCount: typeof item.playCount === 'number' && Number.isInteger(item.playCount) && item.playCount >= 0 ? item.playCount : 0,
      createdAt: validDate(item.createdAt), updatedAt: validDate(item.updatedAt),
    }))
}

export function createSongRepository(database: CifraDatabase, gateway: CloudSongGateway | null) {
  // Uma leitura iniciada antes de uma escrita não pode substituir seu resultado.
  let pending: Promise<unknown> = Promise.resolve()
  function serialized<T>(action: () => Promise<T>): Promise<T> {
    const result = pending.then(action)
    pending = result.catch(() => undefined)
    return result
  }
  function cloud(): CloudSongGateway {
    if (!gateway) throw new Error('A conexão com a nuvem ainda não foi configurada.')
    if (typeof navigator !== 'undefined' && !navigator.onLine) throw new Error('Conecte-se à internet para salvar alterações na sua conta.')
    return gateway
  }
  async function ownedSong(id: number, ownerId?: string): Promise<Song> {
    const song = await database.songs.get(id)
    if (!song || song.ownerId !== ownerId) throw new Error('Música não encontrada neste repertório.')
    return song
  }
  async function getSongs(ownerId?: string): Promise<Song[]> {
    return database.songs.filter((song) => song.ownerId === ownerId).toArray()
  }
  async function cache(rows: CloudSongRow[], ownerId: string, replace = false): Promise<void> {
    if (rows.some((row) => row.user_id !== ownerId)) throw new Error('O repertório recebido pertence a outra conta.')
    await database.transaction('rw', database.songs, async () => {
      const previous = await database.songs.where('ownerId').equals(ownerId).toArray()
      const ids = new Map(previous.map((song) => [song.remoteId, song.id]))
      if (replace) await database.songs.where('ownerId').equals(ownerId).delete()
      await database.songs.bulkPut(rows.map((row) => fromCloud(row, ids.get(row.id))))
    })
  }
  async function refresh(ownerId: string): Promise<void> {
    // Preserva o cache se qualquer página falhar.
    await cache(await cloud().list(ownerId), ownerId, true)
  }
  async function saveSong(draft: SongDraft, id?: number, ownerId?: string, expectedUpdatedAt?: string): Promise<number> {
    const save = async () => {
      const previous = id === undefined ? undefined : await ownedSong(id, ownerId)
      const fields = cleanDraft({ ...draft, playCount: draft.playCount ?? previous?.playCount ?? 0 })
      if (ownerId) {
        const row = previous?.remoteId
          ? await cloud().update(ownerId, previous.remoteId, draftFields(fields), expectedUpdatedAt ?? previous.remoteUpdatedAt!)
          : await cloud().insert(ownerId, draftFields(fields))
        await cache([row], ownerId)
        return (await database.songs.where('[ownerId+remoteId]').equals([ownerId, row.id]).first())!.id!
      }
      const now = new Date()
      if (id !== undefined) {
        await database.songs.update(id, { ...fields, updatedAt: now })
        return id
      }
      const newId = await database.songs.add({ ...fields, playCount: fields.playCount ?? 0, createdAt: now, updatedAt: now })
      if (newId === undefined) throw new Error('Não foi possível gerar o ID da música.')
      return newId
    }
    return ownerId ? serialized(save) : save()
  }
  async function updateSong(id: number, patch: Partial<Pick<Song, 'favorite' | 'playCount'>>, ownerId?: string): Promise<void> {
    const update = async () => {
      const previous = await ownedSong(id, ownerId)
      if (ownerId) {
        const fields: Partial<CloudSongFields> = {}
        if (patch.favorite !== undefined) fields.favorite = patch.favorite
        if (patch.playCount !== undefined) fields.play_count = patch.playCount
        const row = await cloud().update(ownerId, previous.remoteId!, fields, previous.remoteUpdatedAt!)
        await cache([row], ownerId)
      } else await database.songs.update(id, { ...patch, updatedAt: new Date() })
    }
    return ownerId ? serialized(update) : update()
  }
  async function deleteSong(id: number, ownerId?: string): Promise<void> {
    const remove = async () => {
      const previous = await ownedSong(id, ownerId)
      if (ownerId) await cloud().remove(ownerId, previous.remoteId!, previous.remoteUpdatedAt!)
      await database.songs.delete(id)
    }
    return ownerId ? serialized(remove) : remove()
  }
  async function importSongs(items: unknown[], ownerId?: string): Promise<number> {
    const songs = importedSongs(items)
    if (!songs.length) return 0
    if (!ownerId) {
      await database.songs.bulkAdd(songs)
      return songs.length
    }
    return serialized(async () => {
      await cloud().insertMany(ownerId, songs.map((song) => ({
        ...draftFields(song), id: crypto.randomUUID(), created_at: song.createdAt.toISOString(), updated_at: song.updatedAt.toISOString(),
      })))
      await refresh(ownerId)
      return songs.length
    })
  }
  async function getMigrationCount(ownerId: string): Promise<number> {
    const local = await getSongs()
    const completed = new Set((await database.migrations.where('ownerId').equals(ownerId).toArray())
      .filter((entry) => entry.completed).map((entry) => entry.localId))
    return local.filter((song) => !completed.has(song.id!)).length
  }
  async function migrateLocalSongs(ownerId: string): Promise<number> {
    return serialized(async () => {
      const local = await getSongs()
      const rows: CloudSongInsert[] = []
      const localIds: number[] = []
      for (const song of local) {
        const entry = await database.transaction('rw', database.migrations, async () => {
          const key: [string, number] = [ownerId, song.id!]
          const existing = await database.migrations.get(key)
          if (existing) return existing
          const created = { ownerId, localId: song.id!, remoteId: crypto.randomUUID(), completed: false }
          await database.migrations.put(created)
          return created
        })
        if (entry.completed) continue
        rows.push({ ...draftFields(song), id: entry.remoteId, created_at: song.createdAt.toISOString(), updated_at: song.updatedAt.toISOString() })
        localIds.push(song.id!)
      }
      if (rows.length) {
        await cloud().migrateMany(ownerId, rows)
        await database.transaction('rw', database.migrations, async () => {
          for (const id of localIds) await database.migrations.update([ownerId, id], { completed: true })
        })
      }
      await refresh(ownerId)
      return rows.length
    })
  }
  return { getSongs, saveSong, updateSong, deleteSong, importSongs, getMigrationCount, migrateLocalSongs, syncSongs: (ownerId: string) => serialized(() => refresh(ownerId)) }
}

export const { getSongs, saveSong, updateSong, deleteSong, importSongs, getMigrationCount, migrateLocalSongs, syncSongs } =
  createSongRepository(db, supabase ? new SupabaseSongGateway(supabase) : null)
