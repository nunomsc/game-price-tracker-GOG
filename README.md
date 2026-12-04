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
