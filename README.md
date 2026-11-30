# ☕ Busca de Cafeterias

Mecanismo de busca de cafeterias em **JavaScript puro** (sem build, sem dependências) que usa dados em tempo real do **Google Maps** (Places API New).

## Funcionalidades

- Busca por bairro, cidade ou endereço
- Busca pela sua localização atual
- Mapa interativo com marcadores sincronizados com a lista
- Filtros: abertas agora, nota mínima
- Ordenação por relevância, nota ou número de avaliações
- Tema claro/escuro automático

## Como rodar

1. Crie uma chave de API no [Google Cloud Console](https://console.cloud.google.com/):
   - Ative **Maps JavaScript API** e **Places API (New)**
   - Crie uma chave em *APIs e serviços → Credenciais*
   - **Restrinja a chave** por referenciador HTTP (ex.: `http://localhost:*` e `https://SEU-USUARIO.github.io/*`) e apenas a essas duas APIs
2. Sirva a pasta com qualquer servidor estático:
   ```bash
   npx serve .
   # ou
   python3 -m http.server 8000
   ```
3. Abra o endereço no navegador e cole sua chave quando solicitado. Ela fica salva só no `localStorage` do seu navegador — nenhuma chave vai para o repositório.

## Publicar no GitHub Pages

*Settings → Pages → Deploy from a branch → `main` / `(root)`*. O site fica em `https://SEU-USUARIO.github.io/busca-cafeterias/`.

## Estrutura

```
index.html
src/
  app.js     # lógica: carregamento do Maps, busca, filtros, renderização
  style.css
```

## Licença

MIT
