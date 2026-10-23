import { useLiveQuery } from 'dexie-react-hooks'
import { getSongs } from '../db/songRepository'
import type { SortOption } from '../types/song'

export interface SongFilters {
  query: string
  tag: string
  rhythm: string
  key: string
  sort: SortOption
}

export function useSongs(filters: SongFilters, ownerId?: string) {
  return useLiveQuery(async () => {
    const query = filters.query.trim().toLocaleLowerCase()
    let songs = await getSongs(ownerId)
    songs = songs.filter((song) =>
      (!query || [song.title, song.artist, song.content].some((field) => field.toLocaleLowerCase().includes(query))) &&
      (!filters.tag || song.tags.includes(filters.tag)) &&
      (!filters.rhythm || song.rhythm === filters.rhythm) &&
      (!filters.key || song.currentKey === filters.key || song.originalKey === filters.key)
    )
    return songs.sort((a, b) => {
      if (filters.sort === 'playCount') return b.playCount - a.playCount || a.title.localeCompare(b.title)
      if (filters.sort === 'updatedAt') return b.updatedAt.getTime() - a.updatedAt.getTime()
      return a.title.localeCompare(b.title, 'pt-BR')
    })
  }, [filters.query, filters.tag, filters.rhythm, filters.key, filters.sort, ownerId])
}

export function useSongOptions(ownerId?: string) {
  return useLiveQuery(async () => {
    const songs = await getSongs(ownerId)
    return {
      tags: [...new Set(songs.flatMap((song) => song.tags))].sort(),
      rhythms: [...new Set(songs.map((song) => song.rhythm).filter(Boolean))].sort(),
      keys: [...new Set(songs.flatMap((song) => [song.originalKey, song.currentKey]).filter(Boolean))].sort()
    }
  }, [ownerId])
}
