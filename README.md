# ☕ Busca de Cafeterias

> Descubra cafeterias perto de você em segundos. Sem chave de API, sem cadastro e sem cartão de crédito.
![Screenshot do app](docs/screenshot.png)


🔗 **[Testar online](https://acsaintt.github.io/busca-cafeterias/)**

Digite um bairro, uma cidade ou um endereço, ou use sua localização, e veja as cafeterias mapeadas em volta no mapa e em uma lista, da mais próxima para a mais distante. O projeto é feito em **JavaScript puro**, sem build nem framework, e usa apenas serviços gratuitos e dados abertos.

## ✨ Destaques

- 📍 Busca por endereço ou pela sua localização atual
- 🗺️ Mapa interativo com marcadores ligados à lista
- 📏 Raio de 1, 2,5 ou 5 km
- 📶 Filtros de Wi-Fi e mesas ao ar livre
- 🔤 Ordenação por distância ou nome
- 🌗 Tema claro e escuro automático
- ⚡ Cache local para repetir buscas na hora
- 🔓 100% gratuito e sem chave de API

## 🛠️ Tecnologias

- [Leaflet](https://leafletjs.com/): mapa interativo
- [OpenStreetMap](https://www.openstreetmap.org/): mapa e dados
- [Nominatim](https://nominatim.org/): transforma endereço em coordenadas
- [Overpass API](https://overpass-api.de/): consulta as cafeterias mapeadas

## 🚀 Como rodar

Sirva a pasta com qualquer servidor estático:

```bash
npx serve .
# ou
python3 -m http.server 8000
```

Abra `http://localhost:8000`. Não é preciso configurar nada.

## 🌐 Publicar no GitHub Pages

*Settings → Pages → Deploy from a branch → `main` / `(root)`*.

## 📌 Observações

- Os dados são colaborativos: nem toda cafeteria está mapeada e nem todas têm horário, Wi-Fi ou site cadastrados.
- Os serviços públicos do Nominatim e do Overpass têm limites de uso justo. Se o servidor principal estiver ocupado, o app usa uma alternativa com resultados parciais.
- Quer melhorar os dados? Adicione ou corrija cafeterias em [openstreetmap.org](https://www.openstreetmap.org/).

## 📁 Estrutura

```
index.html
src/
  app.js      # busca, filtros e renderização
  style.css   # estilos
```

## 📄 Licença

MIT. Dados © colaboradores do OpenStreetMap (ODbL).
