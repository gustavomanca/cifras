# Cifra Palco

Leitor rápido de imagens para palco. A tela inicial organiza o repertório por estilos, categorias e andamento, sem login. As cifras abrem em fundo preto, com proporção preservada e controles para pedal Bluetooth.

## Leitor de palco — versão atual

- **Início:** escolha um estilo (gênero), uma categoria (tag), um andamento ou combine os três. As contagens dos cartões e chips mostram o total de cifras em cada grupo; a lista abaixo mostra o resultado da combinação. Toque numa música ou em **Abrir seleção** para ir ao palco. **Limpar filtros** recupera o repertório completo. As alterações de metadados salvas no navegador aparecem automaticamente nos grupos.
- **Ordem das músicas:** na lista da home, toque em **Organizar ordem**. Use as setas para subir/descer uma música ou preencha **Posição** e toque em **Mover** para colocá-la em qualquer lugar da seleção. Em uma lista filtrada, somente as posições das músicas visíveis são trocadas; as demais ficam no lugar. A ordem é salva automaticamente neste navegador, vale para a busca, para os grupos e para setas/pedal, e é mantida ao recarregar. **Continuar de onde parou** mantém a cifra atual e segue a sequência reorganizada. Imagens novas entram ao final. **Concluir organização** esconde os controles.
- **Trocar de grupo / continuar:** **Início**, no rodapé, volta para a home e mantém os filtros enquanto o aplicativo estiver aberto. O nome do grupo no rodapé do palco também leva à home. **Continuar de onde parou** recupera a última cifra e a seleção em uso, inclusive após recarregar. O botão Voltar do navegador acompanha a navegação entre início e palco. O endereço sem fragmento abre a home; `#palco` abre o leitor.
- **Próximo / anterior:** `ArrowRight` ou `PageDown` / `ArrowLeft` ou `PageUp`. Setas, botões e pedal percorrem somente a seleção aberta e param nos extremos. Editar os metadados não remove a cifra da seleção em andamento; os grupos são recalculados ao abrir outra seleção.
- **Ir direto para uma imagem:** toque no número entre as setas, digite a posição desejada e toque em **Ir** ou pressione `Enter`. O campo aceita de 1 ao total de imagens da seleção; `Escape` cancela a digitação. A posição corresponde ao contador da seleção, incluindo as imagens ainda sem título.
- **Busca:** permanece no rodapé tanto na home quanto no palco, com os atalhos `Ctrl+K`, `Cmd+K` ou `/`. Digite título, artista, gênero, andamento, tags ou número original do slide; a busca ignora acentos e permite combinar termos. Use `↑` e `↓` para selecionar, `Enter` para abrir ou clique no resultado. `Escape` fecha a busca. A busca consulta todo o repertório: no palco, abrir uma música do grupo atual mantém a seleção; abrir uma música de fora muda a navegação para o repertório completo e exibe um aviso. Buscar a partir da home abre o repertório completo.
- **Buscar por tom / próxima música:** toque no tom da cifra no rodapé para abrir a busca já filtrada pelo mesmo tom, omitindo a cifra atual. Na busca, use o seletor **Tom** ou **Mesmo tom** e combine com texto (por exemplo, selecione `G` e digite `reggae`). Também é possível digitar `F#m`, `G animada` ou `tom:G reggae` diretamente. Notas são comparadas pelo tom, preservando a diferença entre `G`, `Gm`, `Fm` e `F#m`; observações como `G (D)` usam o primeiro tom. **Todos os tons** remove o filtro do seletor. A escolha usa os tons cadastrados nos metadados.
- **Tela cheia:** botão no canto inferior direito, conforme suporte do navegador.
- **Mapeamento Rápido:** abra pelo botão de lápis e preencha título, artista, gênero, andamento e tags separadas por vírgula. Gênero e andamento aceitam sugestões ou texto livre. `Enter` ou **Salvar e próximo** salva todos os campos, avança e foca o título do próximo slide; no último, **Salvar e concluir** salva sem avançar. **Salvar sem avançar** mantém o slide atual. Feche a gaveta para voltar à navegação por pedal.
- **Persistência:** o catálogo inicial já acompanha a publicação; alterações posteriores, a ordem personalizada e o último slide ficam no navegador atual. Os títulos salvos na versão anterior são recuperados automaticamente. **Salvar JSON** salva o formulário atual e baixa o catálogo completo na ordem personalizada, incluindo os slides ainda não mapeados. **Importar JSON** restaura metadados e a sequência das músicas no arquivo, inclusive de backups da versão anterior; os dados dos slides presentes no JSON substituem os dados locais correspondentes. Em backups parciais, a sequência é restaurada apenas entre os itens importados. Arquivos incompatíveis são recusados sem alterações. Não há sincronização automática entre aparelhos.
- **Normalização:** título, artista e gênero recebem Title Case ao salvar, carregar ou importar; conectivos como “de” e “e” ficam em minúsculas após a primeira palavra. Espaços e Unicode são padronizados, andamento fica em minúsculas e tags equivalentes são unificadas. As funções `gerarChaveCanonica` e `formatarNomePadrao` são exportadas no início de `src/App.tsx` e compartilham a implementação em `src/utils/slideMapping.ts`.
- **Duplicatas:** a comparação usa título e artista, ignorando caixa, acentos, pontuação e espaços. O formulário avisa enquanto você digita; a busca sinaliza as músicas repetidas e a importação informa quantas músicas têm múltiplos slides. Títulos vazios são ignorados e artistas diferentes são tratados separadamente. Todos os slides são preservados, permitindo partes ou versões da mesma música.

O modelo `MusicaCifra` está em `src/types/musicaCifra.ts`, com `{ id, slideIndex, titulo, artista, tom, genero, andamento, tags, arquivo }`. O catálogo em `src/data/slides.ts` inclui 191 imagens: 163 com o mapeamento exportado e 28 adicionadas posteriormente. As cinco imagens mais recentes entram nas posições 187 a 191 da ordem original (IDs `slide-259` a `slide-263`), prontas para mapear. As referências às seis imagens novas excluídas foram retiradas. Na limpeza anterior, 68 imagens sem título foram removidas de `public/cifras/`. IDs, índices originais e caminhos dos slides mantidos foram preservados. Os novos mapeamentos salvos pelo aplicativo continuam no navegador; use **Salvar JSON** para exportá-los. Uma cópia do catálogo publicado está em `public/mapeamento-slides.json` e acompanha o build. Para incluir outras imagens, acrescente os itens nesse catálogo e mantenha os IDs existentes.

Execute `npm run test:slides` para verificar migração, metadados, busca, importação/exportação de JSON, agrupamento, combinação de filtros e recuperação da fila de navegação.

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
