export interface MusicaCifra {
  id: string
  slideIndex: number
  titulo: string
  artista: string
  tom: string
  genero: string
  andamento: 'lenta' | 'media' | 'animada' | 'agitada' | string
  tags: string[]
  arquivo: string
}

export type MetadadosCifra = Pick<MusicaCifra, 'titulo' | 'artista' | 'tom' | 'genero' | 'andamento' | 'tags'>
