import type { SupabaseClient } from '@supabase/supabase-js'

export interface CloudSongFields {
  title: string
  artist: string
  original_key: string
  current_key: string
  bpm: number | null
  rhythm: string
  tags: string[]
  content: string
  favorite: boolean
  play_count: number
}

export interface CloudSongInsert extends CloudSongFields {
  id: string
  created_at: string
  updated_at: string
}

export interface CloudSongRow extends CloudSongInsert {
  user_id: string
}

export interface CloudSongGateway {
  list(ownerId: string): Promise<CloudSongRow[]>
  insert(ownerId: string, fields: CloudSongFields): Promise<CloudSongRow>
  update(ownerId: string, id: string, fields: Partial<CloudSongFields>, expectedUpdatedAt: string): Promise<CloudSongRow>
  remove(ownerId: string, id: string, expectedUpdatedAt: string): Promise<void>
  insertMany(ownerId: string, rows: CloudSongInsert[]): Promise<void>
  migrateMany(ownerId: string, rows: CloudSongInsert[]): Promise<void>
}

const connectionError = () => new Error('Não foi possível acessar seu repertório na nuvem. Confira a conexão e tente novamente.')
const conflictError = () => new Error('Esta música mudou em outro aparelho. Sincronize o repertório e reabra a música antes de salvar.')

export class SupabaseSongGateway implements CloudSongGateway {
  constructor(private client: SupabaseClient) {}

  async list(ownerId: string): Promise<CloudSongRow[]> {
    const rows: CloudSongRow[] = []
    let after: string | undefined
    while (true) {
      let query = this.client.from('songs').select('*').eq('user_id', ownerId).order('id').limit(500)
      if (after) query = query.gt('id', after)
      const { data, error } = await query
      if (error || !data) throw connectionError()
      const page = data as CloudSongRow[]
      rows.push(...page)
      if (page.length < 500) return rows
      after = page[page.length - 1].id
    }
  }

  async insert(ownerId: string, fields: CloudSongFields): Promise<CloudSongRow> {
    const { data, error } = await this.client.from('songs').insert({ ...fields, user_id: ownerId }).select().single()
    if (error || !data) throw connectionError()
    return data as CloudSongRow
  }

  async update(ownerId: string, id: string, fields: Partial<CloudSongFields>, expectedUpdatedAt: string): Promise<CloudSongRow> {
    const { data, error } = await this.client.from('songs').update(fields)
      .eq('user_id', ownerId).eq('id', id).eq('updated_at', expectedUpdatedAt).select().maybeSingle()
    if (error) throw connectionError()
    if (!data) throw conflictError()
    return data as CloudSongRow
  }

  async remove(ownerId: string, id: string, expectedUpdatedAt: string): Promise<void> {
    const { data, error } = await this.client.from('songs').delete()
      .eq('user_id', ownerId).eq('id', id).eq('updated_at', expectedUpdatedAt).select('id')
    if (error) throw connectionError()
    if (!data?.length) throw conflictError()
  }

  async insertMany(ownerId: string, rows: CloudSongInsert[]): Promise<void> {
    const { error } = await this.client.from('songs').insert(rows.map((row) => ({ ...row, user_id: ownerId })))
    if (error) throw connectionError()
  }

  async migrateMany(ownerId: string, rows: CloudSongInsert[]): Promise<void> {
    // A repetição ignora cópias existentes e não sobrescreve edições da nuvem.
    const { error } = await this.client.from('songs').upsert(
      rows.map((row) => ({ ...row, user_id: ownerId })),
      { onConflict: 'id', ignoreDuplicates: true },
    )
    if (error) throw connectionError()
  }
}
