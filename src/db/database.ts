import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Song } from '../types/song'

export interface SongMigration {
  ownerId: string
  localId: number
  remoteId: string
  completed: boolean
}

export class CifraDatabase extends Dexie {
  songs!: EntityTable<Song, 'id'>
  migrations!: Table<SongMigration, [string, number]>

  constructor(name = 'cifra-palco-db') {
    super(name)
    this.version(1).stores({
      songs: '++id, title, artist, originalKey, currentKey, rhythm, favorite, playCount, updatedAt, *tags'
    })
    this.version(2).stores({
      songs: '++id, title, artist, originalKey, currentKey, rhythm, favorite, playCount, updatedAt, *tags, ownerId, &[ownerId+remoteId]',
      migrations: '[ownerId+localId], ownerId'
    })
  }
}

export const db = new CifraDatabase()
