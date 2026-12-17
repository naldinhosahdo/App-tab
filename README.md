# 🎸 TabFinger — gerador de tablaturas fingerstyle

Aplicativo web (React + TypeScript + Vite) que gera **tablaturas reais de violão fingerstyle em 6 cordas**,
combinando ao mesmo tempo:

| Voz | Onde fica | Como aparece |
|---|---|---|
| **Baixo** (polegar) | cordas 4–6 | números azuis — fundamental e quinta alternadas |
| **Melodia** (i, m, a) | cordas 1–3 | números amarelos |
| **Harmonia** | entre baixo e melodia | números roxos — notas do acorde que preenchem |
| **Percussão** | cordas graves | **`x`** vermelho — golpe de polegar/palma = caixa no corpo do violão |

Recursos:

- 🎧 **Arranjo a partir do áudio ou MIDI da música** — o app escuta o arquivo, transcreve as notas e monta a
  tablatura em cima delas, com **validação contra o original** (veja abaixo)
- 🔎 Busca por nome da música (ex.: *Despacito*), com sugestões — *só harmonia; a melodia é inventada*
- 🎼 Estilos **Pop/Folk, Reggaeton/Latin, Balada e Bossa nova** e 3 níveis de dificuldade
- 🎹 Acordes exibidos acima da tablatura (opcional)
- ▶️ Reprodutor com síntese de violão no navegador, **controle de BPM ao vivo**, repetição, metrônomo,
  silenciar vozes (estude só o baixo, só a melodia…) e clique num compasso para tocar a partir dele
- ⬇️ Download em **texto (.txt)** e **PDF**, ou copiar para a área de transferência
- 📱 Interface responsiva em português, tema escuro
- 🔌 Arquitetura de provedores pronta para conectar uma **API de IA musical**

---

## Como rodar

Pré-requisito: **Node.js 18+** (recomendado 20 ou 22) e npm.

```bash
# 1. instalar as dependências
npm install

# 2. modo de desenvolvimento (abre em http://localhost:5173)
npm run dev

# 3. testes do motor de arranjo
npm test

# 4. build de produção (gera a pasta dist/) e pré-visualização
npm run build
npm run preview
```

A pasta `dist/` é um site estático: pode ser publicada em Vercel, Netlify, GitHub Pages, S3 etc.

Atalho: **barra de espaço** toca/pausa.

---

## Arranjo fiel: a partir do áudio ou do MIDI

Pela **busca por nome**, o app só conhece tom, andamento e acordes — a melodia é inventada e **não**
corresponde à música. Para um arranjo fiel use a aba **“Arranjar a partir do áudio / MIDI”**:

| Arquivo | O que acontece | Fidelidade esperada |
|---|---|---|
| **MIDI (.mid)** | lê as notas exatas; você escolhe a faixa da melodia | melodia e ritmo exatos |
| **Áudio (MP3, WAV, OGG, M4A)** | o modelo **Basic Pitch** (Spotify, Apache-2.0) transcreve as notas **no seu navegador**; o app detecta andamento, início do compasso, tom, acordes e a linha melódica | alta em gravações limpas (violão/piano + voz); menor em mixagens densas |

O arquivo **não sai do seu computador** (não há upload). Use gravações que você tem direito de usar.

### Validação contra o original

Depois de arranjar, o painel **“Validação contra o original”** mostra:

- **Notas da melodia idênticas** — cada nota da melodia do original tem que estar no mesmo instante da
  tablatura, com a mesma altura (conta também “outra oitava” e “diferentes”);
- **Semelhança harmônica** — tempo a tempo, as notas do violão × as notas de todos os instrumentos do original;
- **Precisão rítmica** — distância entre o instante real de cada nota e a posição dela na tablatura
  (acusa andamento ou início de compasso errados);
- nota por **compasso** (marcada na própria tablatura) e a lista dos compassos mais diferentes;
- **escuta A/B**: o original toca **sincronizado** com o arranjo, com volume separado (“só original”,
  “os dois juntos”, “só arranjo”) — inclusive com o BPM reduzido para estudo.

Se algo estiver deslocado, corrija o **andamento** (÷2, ×2 ou valor exato) ou o **início do compasso 1**
(± 1 tempo) e a validação é recalculada na hora.

**Limites honestos:** em áudio, o “original” é o que o modelo de transcrição ouviu. Com voz, bateria e
vários instrumentos misturados, algumas notas da melodia podem ser confundidas — por isso a escuta A/B é
a palavra final. Para resultado exato, use um MIDI da música. E um único violão não reproduz uma produção
inteira: o objetivo é que **melodia, acordes e ritmo** sejam os do original.

### Como foi testado

`src/analysis/__tests__` usa um **gabarito** (Ode à Alegria, domínio público: melodia + baixo + acordes,
começando fora do tempo zero e com imprecisões de ±15 ms) e verifica: andamento (±1 BPM), início do
compasso (±50 ms), tom (mesmo com harmônicos), acordes (>85% iguais), melodia (>95% idêntica), MIDI
(100% idêntica) e que a validação **acusa** andamento ou início de compasso errados. O mesmo gabarito
renderizado em WAV e transcrito pelo modelo no navegador resultou em 96 BPM, compasso em 0,43 s,
16/16 acordes e 62/62 notas da melodia idênticas ao gabarito.

---

## Estrutura do projeto

```
src/
├── types/music.ts            # Modelo de dados: Arrangement, Measure, TabNote, SongSpec…
├── music/                    # Teoria musical pura (sem React)
│   ├── theory.ts             #   notas, acordes, tonalidades, escalas
│   ├── fretboard.ts          #   afinação, casas, janela de mão
│   ├── random.ts             #   PRNG determinístico (mesmo nome ⇒ mesmo arranjo)
│   └── text.ts               #   normalização de texto
├── engine/                   # Motor de arranjo
│   ├── arranger.ts           #   SongSpec → Arrangement (baixo + melodia + harmonia + x)
│   ├── styles.ts             #   padrões rítmicos por estilo e dificuldade
│   ├── melodyNotation.ts     #   notação compacta de melodia ("E4:2 F4:2 | G4:4")
│   ├── layout.ts             #   colunas da tablatura (UI e exportação)
│   └── __tests__/            #   testes de tocabilidade
├── analysis/                 # Transcrição e validação (arquivo → arranjo fiel)
│   ├── loaders.ts            #   áudio (Basic Pitch no navegador) e MIDI (@tonejs/midi)
│   ├── tempo.ts              #   andamento e início do compasso
│   ├── harmony.ts            #   croma, tonalidade, acordes
│   ├── melody.ts             #   linha melódica (mixagem ou faixa MIDI)
│   ├── buildFromTranscription.ts  # transcrição → SongSpec → arranjo
│   ├── validation.ts         #   relatório arranjo × original
│   └── __tests__/            #   testes com gabarito
├── data/catalog.ts           # Catálogo local de demonstração
├── services/ai/              # Camada de provedores (ponto de integração com IA)
│   ├── types.ts              #   interface ArrangementProvider
│   ├── localProvider.ts      #   motor offline (catálogo + progressão estimada)
│   ├── httpProvider.ts       #   cliente da sua API de IA
│   ├── validate.ts           #   validação das respostas da API
│   └── index.ts              #   fábrica + fallback automático para o motor local
├── audio/
│   ├── synth.ts              # Síntese Karplus-Strong (corda) + percussão, via Web Audio
│   └── player.ts             # Agendador com lookahead, BPM ao vivo, loop, mute por voz
├── export/                   # text.ts (ASCII), pdf.ts (jsPDF sob demanda), download.ts
├── hooks/                    # useArrangement, useImport, usePlayer
├── components/               # SearchPanel, ImportPanel, ValidationPanel, PlayerControls, TabView…
├── App.tsx
└── styles.css
```

O modelo de transcrição fica em `public/models/basic-pitch/` (pesos em base64 num `.txt`, para funcionar em qualquer hospedagem; carregado só quando você importa um áudio). Ao atualizar o pacote `@spotify/basic-pitch`, rode `node scripts/prepare-model.mjs`.

O fluxo é sempre:

```
busca ──▶ ArrangementProvider ──▶ SongSpec ──▶ engine/arranger ──▶ Arrangement ──▶ UI / player / export
                (local ou IA)                                    (ou a IA devolve o Arrangement pronto)
```

### Como o motor monta o arranjo

1. Para cada seção escolhe uma **posição de mão** (janela de ~5 casas) que deixe a melodia e os baixos tocáveis.
2. Posiciona a **melodia** nas cordas agudas (prioridade máxima).
3. Coloca o **baixo** no polegar segundo o padrão do estilo (ex.: reggaeton = bumbo no 1 e no 3), sempre numa
   corda mais grave e com altura menor que a melodia; quando o acorde muda, toca a nova fundamental.
4. Marca os golpes percussivos **`x`** nas cordas 4–6 nos tempos de caixa (2 e 4 no pop/balada; padrão 3+3+2 no reggaeton).
5. Preenche espaços com notas do acorde (**harmonia**) entre baixo e melodia, conforme a dificuldade.

Os testes (`npm test`) verificam: uma nota por corda por instante, baixo abaixo da melodia, casas coerentes
com as alturas e abertura de mão limitada.

---

## Sobre as melodias (importante)

O catálogo local guarda apenas **tonalidade, andamento e progressão de acordes** de músicas protegidas por
direitos autorais (como *Despacito*). Nesse caso a linha melódica é **composta pelo motor** sobre a harmonia
da música — o app avisa isso na tela. Obras em **domínio público** (*Ode à Alegria*, *Brilha, Brilha
Estrelinha*) trazem a melodia original.

Músicas fora do catálogo recebem uma progressão estimada (determinística). Para arranjos fiéis à melodia
original, conecte uma API de IA ou uma fonte licenciada (próxima seção).

---

## Conectando uma API de IA

1. Copie `.env.example` para `.env` e configure:

   ```env
   VITE_ARRANGER_PROVIDER=http
   VITE_AI_API_URL=https://sua-api.exemplo.com
   VITE_AI_TIMEOUT_MS=30000
   ```

2. Sua API deve aceitar:

   ```http
   POST {VITE_AI_API_URL}/arrangements
   Content-Type: application/json

   { "query": "Despacito", "style": "auto", "difficulty": "medio" }
   ```

3. E responder **uma** das formas:

   **a) Especificação da música** — o motor do app monta a tablatura (recomendado; a IA só precisa saber de música, não de tablatura):

   ```json
   {
     "song": {
       "title": "Minha Música",
       "artist": "Artista",
       "key": "G",
       "bpm": 96,
       "style": "pop",
       "capo": 0,
       "sections": [
         {
           "name": "Verso",
           "chords": ["G", "D", "Em", "C D"],
           "melody": "B4:2 B4:2 A4:2 G4:2 | A4:4 D4:4 | E4:2 G4:2 B4:4 | A4:8"
         }
       ]
     }
   }
   ```

   - `chords`: um item por compasso (4/4); dois acordes no mesmo compasso separados por espaço.
   - `melody` (opcional): texto `NOTA:colcheias`, `|` separa compassos, `r` = pausa;
     ou uma lista `[{ "measure": 0, "step": 0, "midi": 71, "duration": 2 }]`.
   - `style`: `pop` | `reggaeton` | `balada` | `bossa`.

   **b) Tablatura pronta** — `{ "arrangement": Arrangement }` no formato de `src/types/music.ts`
   (útil se o seu modelo já gera tablatura).

4. Se a API falhar ou demorar, o app usa automaticamente o motor local e mostra um aviso.

> 🔐 **Nunca coloque chaves de API no front-end.** Variáveis `VITE_*` vão para o navegador. Crie um backend
> (ou função serverless) que guarde a chave, chame o provedor de IA e devolva o JSON acima.

Para outro tipo de integração (WebSocket, SDK próprio etc.), implemente a interface
`ArrangementProvider` em `src/services/ai/types.ts` e registre-a em `src/services/ai/index.ts`.

### Adicionando músicas ao catálogo local

Edite `src/data/catalog.ts` e acrescente uma entrada com `spec` (mesmo formato de `song` acima) e
`aliases` para a busca.

---

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento com recarga automática |
| `npm run build` | checagem de tipos + build de produção em `dist/` |
| `npm run preview` | serve o build de produção localmente |
| `npm test` | testes do motor (Vitest) |
| `npm run typecheck` | apenas checagem de tipos |
