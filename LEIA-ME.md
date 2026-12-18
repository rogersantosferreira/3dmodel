# Visualizador de exercícios em 3D

Modelo 3D que demonstra exercícios de musculação. A pessoa escolhe o exercício e o modelo (manequim, homem, mulher ou músculos), gira e aproxima a câmera, pausa, muda a velocidade e percorre a repetição pela linha do tempo.

Exercícios incluídos: supino reto, flexão de braço, remada curvada, levantamento terra, agachamento livre, desenvolvimento, elevação lateral, rosca direta e tríceps testa.

## Rodar em desenvolvimento

```
npm start
```

Abra http://localhost:5173. Nesse modo não é preciso instalar nada: o three.js vem do CDN indicado no `index.html`, então é preciso internet.

Abrir o `index.html` da raiz com dois cliques não funciona, porque o navegador bloqueia módulos em `file://`. Para isso existe o build, abaixo: os arquivos gerados abrem direto do disco.

## Build estático

```
npm install          # só na primeira vez
npm run build        # gera dist/ para hospedar
npm run preview      # confere o resultado em http://localhost:5173
```

| Comando | Saída | Uso |
|---|---|---|
| `npm run build` | `dist/index.html`, `dist/app.js` (cerca de 620 KB) e `dist/assets/` (os modelos) | Hospedar em qualquer servidor estático |
| `npm run build:unico` | `dist/visualizador.html` (cerca de 630 KB) | Um arquivo só, que abre com dois cliques. Traz apenas o manequim |

Nos dois casos o three.js entra no pacote e a página deixa de depender do CDN. A única coisa que ainda vem de fora são as fontes do Google; sem internet a página usa as fontes do sistema.

## Publicar no GitHub Pages

O arquivo `.github/workflows/pages.yml` gera o build e publica a cada push na branch `main`.

1. Crie um repositório vazio em https://github.com/new. No plano gratuito o GitHub Pages exige repositório público.
2. Na pasta do projeto:
   ```
   git init -b main
   git add .
   git commit -m "Visualizador de exercícios em 3D"
   git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
   git push -u origin main
   ```
3. No repositório, abra Settings > Pages e, em "Build and deployment", escolha Source: **GitHub Actions**.
4. Acompanhe na aba Actions. Ao terminar, o site fica em `https://SEU_USUARIO.github.io/SEU_REPOSITORIO/`.

Daí em diante, cada `git push` atualiza o site.

## Como a animação é feita

As animações não vêm de captura de vídeo. Cada exercício descreve o movimento em código: por onde a barra passa e onde mãos e pés ficam apoiados. O `src/rig.js` calcula as rotações de ombros, cotovelos, quadris e joelhos por cinemática inversa. O resultado é limpo, sem tremor, e cada exercício ocupa poucos KB.

| Arquivo | Função |
|---|---|
| `src/modelos.js` | Lista dos modelos e carregamento de cada um |
| `src/manequim.js` | Constrói o manequim e o esqueleto por código |
| `src/medidas.js` | Mede a superfície do corpo de cada modelo |
| `src/musculos.js` | Catálogo de músculos do modelo muscular e o destaque dos trabalhados |
| `src/pele.js` | Ossos auxiliares que preservam o volume da pele nas articulações |
| `src/rig.js` | Posa o avatar: IK de braços e pernas, pegada das mãos, dedos |
| `src/ciclo.js` | Ritmo da repetição: ida, pausa, volta, pausa |
| `src/equipamentos.js` | Barra, halter, banco, suporte e colchonete feitos com geometria simples |
| `src/exercicios/` | Um arquivo por exercício, o `indice.js` com a lista e o `comum.js` com posturas reaproveitadas |
| `src/cena.js` | Luzes, piso, câmera e controles de girar e aproximar |
| `src/main.js` | Liga tudo à página |

## O que dá realismo à animação

| Recurso | Onde fica |
|---|---|
| Ritmo de esforço: a fase em que o músculo vence a carga arranca forte, perde velocidade no ponto difícil e freia no fim; a outra fase é controlada | `src/ciclo.js` |
| Série de 8 repetições com cansaço: as últimas são mais lentas, um pouco mais curtas e tremem mais | `src/vida.js` e `src/main.js` |
| Nenhuma repetição igual à outra: profundidade e duração variam um pouco | `src/vida.js` |
| Respiração sincronizada com o movimento: inspira cedendo à carga, solta o ar no esforço | `ciclo.folego` e `respirar`, em `src/exercicios/comum.js` |
| Barra nunca perfeitamente nivelada, com tremor no esforço; um braço adianta o outro | `maosNaBarra`, em `src/exercicios/comum.js` |
| Oscilação do peso sobre os pés e pequenos movimentos da cabeça | `posicionarTronco` |
| Rosto (homem e mulher): pisca, o olhar se mexe e compensa a inclinação da cabeça, e no esforço os olhos apertam e a boca entreabre | `criarRosto`, em `src/vida.js` |
| Luz de estúdio com ambiente refletido, curva de filme, sombra suave, piso emborrachado em placas, barra recartilhada e anilhas com o peso gravado | `src/cena.js` e `src/equipamentos.js` |

Tudo isso é calculado, sem captura de movimento. Para desligar as oscilações em um teste ou em uma imagem de referência, deixe `rig.vida` indefinido.

## Nada atravessa nada

Barra, halteres e anilhas nunca entram no corpo, e o corpo não passa do chão nem afunda no banco. Isso vale para qualquer modelo, porque as medidas vêm da malha de cada um:

- O `src/medidas.js` mede, ao carregar o modelo, o perfil da frente das coxas e das canelas, além de costas, peito, trapézio, abdômen, rosto e nuca.
- `frenteDasPernas(rig, altura)`, em `src/exercicios/comum.js`, diz até onde as pernas avançam na pose atual. Os exercícios em que a barra passa pelas pernas (levantamento terra, remada, rosca) usam isso para ela subir rente, sem entrar.
- O levantamento terra é resolvido pela mecânica do movimento: a canela fica na vertical quando a barra passa pelo joelho e o quadril sai do comprimento do tronco e da coxa.
- Na flexão a mão é espalmada (`rig.espalmar`), para o polegar não entrar no chão; no banco, a cabeça apoia no estofado.
- O cabelo da mulher fica preso em coque: cabelo solto não é simulado e atravessaria a barra do agachamento.

### Testes

Dois testes automáticos abrem o visualizador em um navegador sem janela (Chrome ou Edge já instalados) e conferem os nove exercícios nos quatro modelos. Rode os dois sempre que criar ou alterar um exercício ou um modelo:

```
npm start                  # em um terminal
npm run teste:colisoes     # em outro: procura equipamento dentro do corpo, corpo no chão ou no banco
npm run teste:movimento    # duas séries completas de cada exercício: saltos, mãos soltas da barra
```

Para testar só uma parte: `node testes/colisoes.mjs homem,mulher supino-reto`. Com `VIVA=1` antes do comando, o teste de colisões roda com oscilação e cansaço ligados.

O que os testes não cobrem: partes do corpo atravessando outras partes do corpo (por exemplo, o antebraço encostando no braço no alto da rosca) e o cabelo com transparência.

## Adicionar um exercício

1. Copie o arquivo mais parecido em `src/exercicios/`:
   - em pé com barra: `rosca-direta.js`, `desenvolvimento.js`, `agachamento-livre.js`
   - tronco inclinado: `remada-curvada.js`, `levantamento-terra.js`
   - com halteres: `elevacao-lateral.js`
   - deitado no banco: `supino-reto.js`, `triceps-testa.js`
   - no chão: `flexao-de-braco.js`
2. Troque `id`, `nome`, `grupo`, `musculos`, `passos`, `atencao` e os tempos do `criarCiclo`.
3. Em `montar`, crie os equipamentos. Em `posar(rig, t, cena)`, posicione o corpo para o instante `t` (0 a 1). `ciclo.progresso(t, rig.vida)` devolve 0 na posição inicial e 1 no fim da ida. Em `criarCiclo`, informe em qual fase está o esforço (`esforco: 'ida'` ou `'volta'`).
4. Inclua o exercício em `src/exercicios/indice.js`.
5. Rode `npm run teste:colisoes` e `npm run teste:movimento`.

Funções mais usadas:

| Função | O que faz |
|---|---|
| `posicionarTronco(rig, {quadril, inclinacao})` | Coloca o quadril e inclina o tronco à frente |
| `pesNoChao(rig, {afastamento, abertura})` | Apoia os dois pés e resolve as pernas |
| `rig.segurar(lado, ponto, polo, mao)` | Leva a mão até a barra, orienta a palma e fecha os dedos |
| `rig.ikBraco` e `rig.ikPerna` | Posicionam um braço ou uma perna por um ponto de apoio |
| `rig.girar(osso, eixo, angulo)` | Gira um osso (coluna, pescoço, ombro) |

Convenções: medidas em metros, `+Y` para cima, `+Z` para a frente do avatar, `+X` é o lado esquerdo dele. `lado = 1` é o esquerdo, `lado = -1` o direito.

## Embutir em um app

Carregue a página em um WebView ou iframe. O exercício vai depois do `#` e as opções na query string:

```
index.html?ui=0&tema=dark&vista=lado#agachamento-livre
```

| Parâmetro | Efeito |
|---|---|
| `#id` | Exercício exibido (`supino-reto`, `rosca-direta`, ...) |
| `modelo=` | Modelo exibido: `manequim`, `homem`, `mulher` ou `musculos` |
| `ui=0` | Esconde a ficha de texto e deixa só a animação e os controles |
| `tema=dark` ou `tema=light` | Força o tema |
| `vista=` | Ângulo inicial da câmera (`perspectiva`, `lado`, ...) |
| `pausa=1` | Começa pausado |
| `t=0.4` | Começa nesse ponto da repetição (0 a 1) |
| `cam=x,y,z` e `alvo=x,y,z` | Câmera livre |

## Modelos

A chave "Modelo" na página alterna entre quatro opções. A escolha fica guardada no navegador e também pode vir pela URL (`?modelo=homem`).

| Modelo | Origem | Tamanho |
|---|---|---|
| Manequim | Gerado por código em `src/manequim.js`. Abre na hora, sem download | 0 |
| Homem | `assets/modelos/homem.glb` | 2,6 MB |
| Mulher | `assets/modelos/mulher.glb` | 3,4 MB |
| Músculos | Gerado por código em `src/musculos.js`, sobre uma versão fina do manequim | 0 |

O homem e a mulher vêm da biblioteca Microsoft Rocketbox, de licença MIT, que permite uso comercial e redistribuição desde que o aviso de licença acompanhe os arquivos. O aviso e a lista do que foi alterado estão em `assets/modelos/LICENCA.md`; mantenha esse arquivo junto dos modelos.

O homem e a mulher só são baixados quando escolhidos. Com a página aberta direto do disco (`file://`) o navegador não deixa carregá-los, e ela mostra o manequim.

### Modelo muscular

Mostra 35 músculos de cada lado do corpo, formados por feixes de fibras presos aos ossos. Os feixes são redesenhados a cada quadro: quando a articulação fecha, o músculo encurta e engrossa. Os músculos principais do exercício aparecem em vermelho forte e os que ajudam em vermelho claro, ambos translúcidos; músculos profundos (romboides, supraespinhal) aparecem através dos que os cobrem.

O destaque vem dos nomes em `musculos.primarios` e `musculos.secundarios` de cada exercício. Os nomes aceitos são os do catálogo `MUSCULOS`, no `src/musculos.js`, mais alguns apelidos ("Tríceps", "Bíceps", "Trapézio", "Antebraços", "Abdômen"). Para acrescentar ou remodelar um músculo, edite esse catálogo: cada feixe tem origem, pontos de passagem e inserção, com o osso a que cada ponto fica preso.

### Pele dos modelos realistas

O `src/pele.js` cria, em cada ombro, cotovelo, quadril e joelho do homem e da mulher, um osso auxiliar que gira a metade do que o membro gira. Sem isso a pele "amassa" quando o braço sobe acima da cabeça. Nos exercícios com o braço erguido, `rig.elevarOmbro` faz a clavícula subir junto, como no corpo real.

### Acrescentar outro personagem

1. Exporte o personagem em GLB, de pé na origem, olhando para +Z, em metros.
2. Os ossos precisam ter os nomes do padrão Mixamo: Hips, Spine, Spine1, Spine2, Neck, Head, LeftShoulder, LeftArm, LeftForeArm, LeftHand, LeftUpLeg, LeftLeg, LeftFoot, LeftToeBase e os dedos (LeftHandThumb1 a 3, LeftHandIndex1 a 3, Middle, Ring, Pinky), mais os equivalentes Right. A pose de repouso pode ser em T ou em A.
3. Inclua uma linha em `MODELOS`, no `src/modelos.js`.

Não é preciso ajustar os exercícios: o `src/medidas.js` mede o corpo de cada modelo ao carregar (costas, peito, trapézio, abdômen, rosto) e os exercícios usam essas medidas para encostar banco e barra.
