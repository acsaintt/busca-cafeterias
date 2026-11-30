# ☕ Busca de Cafeterias

Mecanismo de busca de cafeterias em **JavaScript puro** (sem build, sem dependências no código), usando dados abertos e **100% gratuito**: sem chave de API, sem cartão de crédito.

## Tecnologias

- [Leaflet](https://leafletjs.com/) — mapa interativo
- [OpenStreetMap](https://www.openstreetmap.org/) — mapa e dados de cafeterias
- [Nominatim](https://nominatim.org/) — converte endereço digitado em coordenadas
- [Overpass API](https://overpass-api.de/) — consulta as cafeterias mapeadas em volta do ponto

## Funcionalidades

- Busca por bairro, cidade ou endereço
- Busca pela sua localização atual
- Raio de 1, 2,5 ou 5 km
- Mapa com marcadores sincronizados com a lista
- Filtros: Wi-Fi e mesas ao ar livre
- Ordenação por distância ou nome
- Tema claro/escuro automático

## Como rodar

Sirva a pasta com qualquer servidor estático:

```bash
npx serve .
# ou
python3 -m http.server 8000
```

Abra `http://localhost:8000`. Não é preciso configurar nada.

## Publicar no GitHub Pages

*Settings → Pages → Deploy from a branch → `main` / `(root)`*.

## Observações

- Os dados são colaborativos: nem toda cafeteria está mapeada e nem todas têm horário, Wi-Fi ou site cadastrados.
- Os serviços públicos do Nominatim e do Overpass têm limites de uso justo. Este projeto é leve e pensado para uso pessoal ou de portfólio. Para alto tráfego, use servidores próprios.
- Quer melhorar os dados? Adicione ou corrija cafeterias em [openstreetmap.org](https://www.openstreetmap.org/).

## Estrutura

```
index.html
src/
  app.js
  style.css
```

## Licença

MIT. Dados © colaboradores do OpenStreetMap (ODbL).
