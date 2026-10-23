# Cifra Palco

Leitor rápido de imagens para palco. A tela principal abre diretamente os slides, sem login, em fundo preto, com proporção preservada e controles para pedal Bluetooth.

## Leitor de palco — versão atual

- **Próximo / anterior:** `ArrowRight` ou `PageDown` / `ArrowLeft` ou `PageUp`. Os extremos não dão a volta para o outro lado.
- **Busca:** `Ctrl+K`, `Cmd+K` ou `/`. Digite título, artista, gênero, andamento, tags ou número do slide; a busca ignora acentos e permite combinar termos. Use `↑` e `↓` para selecionar, `Enter` para abrir ou clique no resultado. `Escape` fecha a busca.
- **Tela cheia:** botão no canto inferior direito, conforme suporte do navegador.
- **Mapeamento Rápido:** abra pelo botão de lápis e preencha título, artista, gênero, andamento e tags separadas por vírgula. Gênero e andamento aceitam sugestões ou texto livre. `Enter` ou **Salvar e próximo** salva todos os campos, avança e foca o título do próximo slide; no último, **Salvar e concluir** salva sem avançar. **Salvar sem avançar** mantém o slide atual. Feche a gaveta para voltar à navegação por pedal.
- **Persistência:** o catálogo inicial já acompanha a publicação; alterações posteriores e o último slide ficam no navegador atual. Os títulos salvos na versão anterior são recuperados automaticamente. **Salvar JSON** salva o formulário atual e baixa o catálogo completo, incluindo os slides ainda não mapeados. **Importar JSON** restaura metadados para os slides correspondentes, inclusive de backups da versão anterior; os dados dos slides presentes no JSON substituem os dados locais correspondentes. Arquivos incompatíveis são recusados sem alterações. Não há sincronização automática entre aparelhos.
- **Normalização:** título, artista e gênero recebem Title Case ao salvar, carregar ou importar; conectivos como “de” e “e” ficam em minúsculas após a primeira palavra. Espaços e Unicode são padronizados, andamento fica em minúsculas e tags equivalentes são unificadas. As funções `gerarChaveCanonica` e `formatarNomePadrao` são exportadas no início de `src/App.tsx` e compartilham a implementação em `src/utils/slideMapping.ts`.
- **Duplicatas:** a comparação usa título e artista, ignorando caixa, acentos, pontuação e espaços. O formulário avisa enquanto você digita; a busca sinaliza as músicas repetidas e a importação informa quantas músicas têm múltiplos slides. Títulos vazios são ignorados e artistas diferentes são tratados separadamente. Todos os slides são preservados, permitindo partes ou versões da mesma música.

O modelo `MusicaCifra` está em `src/types/musicaCifra.ts`, com `{ id, slideIndex, titulo, artista, tom, genero, andamento, tags, arquivo }`. O catálogo em `src/data/slides.ts` já inclui o mapeamento exportado: 163 imagens com metadados prontos para uso em outros dispositivos. As 68 imagens sem título foram removidas de `public/cifras/`. IDs, índices originais e caminhos dos slides mantidos foram preservados; o contador de navegação mostra a posição entre os 163 slides disponíveis. Uma cópia do catálogo publicado está em `public/mapeamento-slides.json` e acompanha o build. Para incluir outras imagens, acrescente os itens nesse catálogo e mantenha os IDs existentes.

Execute `npm run test:slides` para verificar migração, metadados, busca e importação/exportação de JSON.

O leitor usa somente imagens. A documentação após a instalação descreve a versão textual anterior; seus componentes permanecem no projeto, mas não são carregados pela tela principal.

## Instalação

```bash
cd cifra-palco
npm install
npm run dev
```

Abra a URL informada pelo Vite (normalmente `http://localhost:5173`). Para uma verificação de produção:

```bash
npm run build
```

Para executar os testes de conversão, renderização, armazenamento e migração:

```bash
npm test
```

## Uso

- Cadastre músicas, letras/cifras, tom, BPM, ritmo e tags.
- O editor aceita ChordPro diretamente, por exemplo: `{title: Minha música}`, `{artist: Artista}`, `{key: Am}` e `[Am]Letra da [D]música`.
- Para cifras tradicionais (uma linha de acordes sobre a letra), use **Converter cifra tradicional** antes de salvar e revise o resultado.
- Use a pesquisa global e os filtros do dashboard.
- Abra uma música para usar o modo palco: os acordes ChordPro ficam alinhados sobre as sílabas, e transposição, zoom, tela cheia e auto-scroll estão disponíveis ali.
- **Exportar JSON** gera um backup; **Importar** aceita tanto esse backup quanto uma lista JSON de músicas compatíveis. A importação adiciona músicas ao repertório existente.

Sem as variáveis do Supabase configuradas, os dados permanecem neste navegador/aparelho. Com a integração configurada, o repertório da conta é salvo no Supabase e tem uma cópia local separada para cada usuário. Exporte backups periodicamente.

## Configurar o Supabase

1. Acesse [o painel do Supabase](https://supabase.com/dashboard), crie uma conta se necessário e escolha **New project**. Dê um nome ao projeto e aguarde sua criação. A senha do banco é usada no painel, não no aplicativo.
2. Abra o **SQL Editor** do projeto e execute o conteúdo de [`supabase/migrations/202610200001_songs.sql`](supabase/migrations/202610200001_songs.sql) uma vez. Esse arquivo cria a tabela, os índices, o controle de versões por data de atualização e as políticas de acesso por usuário (RLS).
3. Copie `.env.example` para `.env.local` e preencha com a URL e a chave pública do projeto, disponíveis no painel de conexão:

   ```dotenv
   VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=SUA_CHAVE_PUBLICAVEL
   ```

   Use a **Publishable Key** (ou a chave legada `anon`). Nunca coloque uma chave secreta ou `service_role` nessas variáveis: elas são incluídas no aplicativo que roda no navegador. `.env.local` é ignorado pelo Git.
4. Nas configurações de URL do **Authentication**, configure o endereço do aplicativo e os redirecionamentos permitidos. Durante o desenvolvimento, inclua `http://localhost:5173`; depois, configure também o endereço HTTPS publicado. Se o Vite estiver em outra porta, use o endereço exato informado no terminal.
5. Reinicie `npm run dev`. A tela de login aparecerá. Escolha **Criar uma conta**, confirme o e-mail quando solicitado e entre. A conta do aplicativo é cadastrada nessa tela; a conta do painel Supabase serve para administrar o projeto.

Para o build publicado, configure as mesmas variáveis na hospedagem **antes** de executar `npm run build`. A pasta gerada para publicação é `dist`. O Supabase armazena os dados e autentica usuários; o site precisa de hospedagem própria.

Referências: [React + Supabase](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs), [autenticação](https://supabase.com/docs/guides/auth/quickstarts/react) e [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Levar as músicas atuais para sua conta

- Entre no aplicativo **no mesmo navegador e endereço em que cadastrou as músicas**. Aparecerá a opção **Copiar músicas para minha conta**. Ela copia as músicas locais para o Supabase e mantém os originais no navegador.
- A migração pode ser repetida após uma falha de conexão sem criar novas cópias das mesmas músicas nem sobrescrever edições feitas na nuvem. A cópia para uma conta é feita uma vez; alterações posteriores no repertório local antigo não são enviadas novamente por essa migração.
- Se você já mudou de endereço ou navegador, use **Exportar JSON** no aplicativo antigo e **Importar** estando conectado à sua conta no novo endereço. A importação de JSON adiciona músicas; repetir a importação do mesmo backup cria novas cópias.
- No tablet ou celular, abra o endereço publicado e entre **na mesma conta do aplicativo** para carregar o repertório.

## Sincronização e conexão

O repertório da conta é atualizado ao entrar, ao voltar para o aplicativo, a cada 30 segundos enquanto a página está visível e pelo botão **Sincronizar**. Criar, editar, importar, favoritar ou excluir uma música exige conexão e só altera o cache após a confirmação do servidor. Uma edição iniciada antes de uma alteração em outro aparelho é recusada; sincronize e reabra a música para editar a versão atual.

Depois que o aplicativo estiver aberto e as músicas carregadas, o modo palco pode consultar a cópia local se a internet cair. Essa cópia é mantida se uma sincronização falhar. **Instalação como PWA e abertura do aplicativo sem conexão ainda não foram implementadas**; abrir ou recarregar o site e recuperar a sessão pode exigir internet. Não há fila de edições offline.

Os testes usam um IndexedDB em memória e uma implementação simulada da nuvem. O login real e as políticas SQL precisam ser conferidos no projeto Supabase depois da configuração.

## Estrutura

```text
src/
  components/   # Lista, formulário, visualizador e controles de palco
  db/           # Schema Dexie e repositório de músicas
  hooks/        # Consulta reativa ao banco e auto-scroll
  lib/          # Cliente Supabase opcional
  types/        # Tipos de domínio
  utils/        # Parse, conversão e renderização ChordPro
```
