export type SortOption = 'title' | 'updatedAt' | 'playCount'

export interface Song {
  id?: number
  title: string
  artist: string
  originalKey: string
  currentKey: string
  bpm?: number
  rhythm: string
  tags: string[]
  content: string
  favorite: boolean
  playCount: number
  createdAt: Date
  updatedAt: Date
  ownerId?: string
  remoteId?: string
  remoteUpdatedAt?: string
}

export type SongDraft = Omit<Song, 'id' | 'createdAt' | 'updatedAt' | 'playCount' | 'ownerId' | 'remoteId' | 'remoteUpdatedAt'> & { playCount?: number }
