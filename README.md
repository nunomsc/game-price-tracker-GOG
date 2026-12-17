<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/6c4ad0d9-773c-4ec9-9466-dd894cb0d157

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Atualização automática da GOG

Em **Explorar Jogos**, clique em **Atualizar da GOG**. A aplicação recolhe todas
as páginas do catálogo para Portugal, em EUR, sem DLCs, e importa os preços no
histórico com a data de Lisboa. Mostra o progresso e permite cancelar a recolha.
Só importa após terminar todas as páginas; preços indisponíveis não são gravados
como zero. A importação manual de JSON continua disponível.

O endpoint `/api/gog/catalog` liga à GOG pelo servidor. Funciona com `npm run dev`
e `npm run preview`. Para produção, execute `npm run build` e `npm start`
(Node.js 20 ou superior). Publicar apenas a pasta `dist` num alojamento estático
não disponibiliza este endpoint.

Testes: `node --import tsx --test src/lib/gogCatalog.test.ts`.

## Alertas de preço-alvo

Na Lista de Desejos, defina um valor em EUR no cartão de cada jogo e clique em
**Guardar**. O sino recebe um aviso quando o preço observado é igual ou inferior
ao alvo, incluindo quando essa condição já se verifica ao guardar. O alerta só
volta a disparar depois de se observar um preço acima do alvo e uma nova descida.
Pode editar o valor ou **Desativar** o alerta; jogos adquiridos ou fora da lista
de desejos não geram avisos.

Os alvos são guardados por conta neste navegador. A verificação acontece com a
aplicação aberta, ao carregar ou atualizar os dados; não existe recolha agendada,
envio de email ou notificação com a aplicação fechada. Preços indisponíveis não
são tratados como gratuitos.

Testes dos alertas: `node --import tsx --test src/lib/priceAlerts.test.ts`.

## Página Steam

Selecione **Steam** na navegação ou abra `/#steam`. Pesquise pelo nome, link
da loja ou App ID e escolha **Acompanhar**. **Atualizar preços Steam** recolhe
os preços dos jogos acompanhados para Portugal, em EUR. Os separadores Lista de
Desejos, Adquiridos e Comparativo mostram apenas a plataforma selecionada.
Adicione um jogo à lista de desejos para definir o seu preço-alvo.

Em **Ver detalhes**, a ficha Steam inclui descrição, géneros, estúdio, editora,
lançamento, sistemas operativos, funcionalidades, capa e screenshots disponíveis.
Jogos já guardados sem ficha carregam-na automaticamente ao abrir os detalhes;
**Atualizar ficha Steam** volta a consultar a informação sem alterar o histórico
de preços ou a capa personalizada. As fichas são guardadas com os jogos e incluídas
no backup. As datas de lançamento mantêm o texto fornecido pela Steam.

O histórico Steam começa na primeira recolha, com uma observação por dia de
Lisboa. Jogos sem preço disponível não são tratados como gratuitos. Os IDs
`steam:<appid>` mantêm históricos e alertas separados dos jogos da GOG.
A atualização de vários jogos só é importada quando todas as consultas terminam.
Não é importado o catálogo completo nem a biblioteca da conta Steam.

O endpoint `/api/steam/store` funciona em desenvolvimento, preview e no servidor
de produção. Usa os endpoints públicos da loja `storesearch` e `appdetails`,
sem chave; não têm garantia de estabilidade e podem impor limites de pedidos.
O servidor aplica timeout e cache de um minuto. O histórico e os jogos usam o
armazenamento e o backup existentes; os alvos de preço continuam locais.

Testes: `node --import tsx --test src/lib/*.test.ts server/*.test.ts`.
