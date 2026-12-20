import type { SeedTrack } from "./types";

const track: SeedTrack = {
  slug: "flow",
  name: "Flow",
  tagline: "Comece a jornada: entenda a IA generativa e use-a com confiança desde o primeiro dia.",
  description:
    "A trilha Flow é a porta de entrada da plataforma. Em três cursos curtos e práticos, você entende o que são os modelos de linguagem, aprende a escrever prompts que funcionam e monta um fluxo de trabalho pessoal com IA — com atenção a privacidade, verificação de respostas e uso responsável. Não exige programação nem conhecimento prévio.",
  position: 1,
  courses: [
    // ============================================================
    // CURSO 1
    // ============================================================
    {
      slug: "fundamentos-de-ia-generativa",
      title: "Fundamentos de IA Generativa",
      summary:
        "Entenda o que são os LLMs, como eles geram texto e quais são seus limites antes de confiar neles.",
      descriptionMd: `Antes de usar bem uma ferramenta, é preciso entender como ela funciona. Neste curso você vai descobrir o que é um **modelo de linguagem de grande porte (LLM)**, o que são **tokens**, por que existe uma **janela de contexto**, qual a diferença entre **treinamento e inferência** e como parâmetros como a **temperatura** mudam as respostas.

Na parte final, estudamos as limitações: **alucinações**, vieses, data de corte do conhecimento e questões éticas. O objetivo é que você termine o curso sabendo exatamente quando a IA generativa ajuda — e quando ela pode atrapalhar.`,
      level: "beginner",
      starterQuestions: [
        "Quantas palavras cabem, aproximadamente, em 1.000 tokens?",
        "Qual a diferença entre treinamento e inferência em um LLM?",
        "Por que um modelo de linguagem alucina e como posso reduzir isso?",
      ],
      modules: [
        {
          title: "O que é IA generativa",
          lessons: [
            {
              title: "O que é um LLM e como ele gera texto",
              type: "video",
              videoUrl: null,
              durationMin: 12,
              contentMd: `# O que é um LLM e como ele gera texto

*Transcrição e notas do vídeo.*

## IA generativa em uma frase

**IA generativa** é o ramo da inteligência artificial que cria conteúdo novo — texto, imagens, áudio, código — a partir de padrões aprendidos em grandes volumes de dados. Os sistemas de texto mais conhecidos são os **LLMs** (*Large Language Models*, ou modelos de linguagem de grande porte).

## O que significa "modelo de linguagem"

Um modelo de linguagem é um programa treinado para uma tarefa aparentemente simples: **prever o próximo pedaço de texto**. Dado o início "O céu está", o modelo calcula a probabilidade de cada continuação possível — "azul", "nublado", "limpo" — e escolhe uma delas.

O "grande porte" se refere a dois fatores:

- **Quantidade de parâmetros**: os números internos ajustados durante o treinamento. LLMs modernos têm de bilhões a centenas de bilhões de parâmetros.
- **Quantidade de dados**: o treinamento usa trilhões de tokens de texto (livros, sites, código, artigos).

## Geração autorregressiva

O LLM não escreve a resposta inteira de uma vez. Ele funciona de forma **autorregressiva**:

1. Lê o texto de entrada (o *prompt*).
2. Prevê o próximo token.
3. Acrescenta esse token ao texto.
4. Repete o processo até atingir um ponto de parada.

É por isso que, em muitas interfaces, você vê a resposta "aparecendo" palavra por palavra. Cada novo pedaço depende de tudo que veio antes.

## A arquitetura Transformer

Quase todos os LLMs atuais usam a arquitetura **Transformer**, apresentada em 2017 no artigo "Attention Is All You Need". A peça central é o mecanismo de **atenção** (*attention*), que permite ao modelo pesar a relevância de cada palavra do contexto ao gerar a próxima. Na frase "O gato subiu no telhado porque **ele** estava com medo", a atenção ajuda o modelo a relacionar "ele" com "gato".

## O que um LLM *não* é

| Mito | Realidade |
|---|---|
| "Ele pesquisa na internet a cada resposta." | Por padrão, responde a partir do que aprendeu no treinamento. Só busca na web se tiver uma ferramenta de busca conectada. |
| "Ele entende como um humano." | Ele modela padrões estatísticos da linguagem; não tem experiências nem intenções. |
| "Ele sempre sabe quando está errado." | Ele pode gerar textos fluentes e incorretos com a mesma confiança. |

## Exemplo prático

Prompt: *"Complete: A capital do Brasil é"*

O modelo atribui alta probabilidade a "Brasília" porque essa sequência apareceu muitas vezes nos dados de treinamento. Ele não "consulta" um banco de dados de capitais — reconhece um padrão muito forte.

## Resumo do vídeo

- Um LLM é um modelo treinado para **prever o próximo token**.
- Ele gera texto de forma **autorregressiva**, um token por vez.
- A arquitetura dominante é o **Transformer**, baseada em **atenção**.
- Fluência não é garantia de correção: isso será tema da aula sobre alucinações.`,
            },
            {
              title: "Tokens: a unidade de medida dos modelos",
              type: "text",
              videoUrl: null,
              durationMin: 9,
              contentMd: `# Tokens: a unidade de medida dos modelos

Quando falamos de limites, custos e velocidade de um LLM, a unidade usada quase nunca é "palavra" ou "caractere", e sim **token**.

## O que é um token

Um **token** é um pedaço de texto que o modelo trata como unidade. Pode ser uma palavra inteira, parte de uma palavra, um sinal de pontuação ou até um espaço. O processo de dividir um texto em tokens se chama **tokenização**, e o componente que faz isso é o **tokenizador**.

Exemplo ilustrativo (a divisão exata varia de modelo para modelo):

| Texto | Possível divisão em tokens |
|---|---|
| "gato" | \`gato\` (1 token) |
| "inconstitucionalmente" | \`in\` + \`constitu\` + \`cional\` + \`mente\` (4 tokens) |
| "Olá, mundo!" | \`Olá\` + \`,\` + \` mundo\` + \`!\` (4 tokens) |

Palavras comuns tendem a virar um único token; palavras raras ou longas são quebradas em várias partes.

## Regra prática de conversão

Para textos em **inglês**, uma aproximação bastante usada é:

- **1 token ≈ 4 caracteres**
- **1 token ≈ 0,75 palavra**, ou seja, **100 tokens ≈ 75 palavras**
- **1.000 tokens ≈ 750 palavras**

Em **português**, a mesma quantidade de texto costuma consumir **mais tokens**, porque os tokenizadores geralmente foram construídos com mais dados em inglês e quebram palavras com acentos e flexões em pedaços menores. Uma estimativa conservadora é contar com algo entre **20% e 50% a mais de tokens** do que o mesmo conteúdo em inglês.

## Por que tokens importam

1. **Limite de contexto**: a janela de contexto de um modelo é medida em tokens (veja a próxima aula).
2. **Limite de resposta**: a maioria das APIs permite definir um máximo de tokens de saída (por exemplo, o parâmetro *max output tokens*). Se a resposta atingir esse limite, ela é cortada no meio.
3. **Custo**: serviços pagos costumam cobrar por milhão de tokens, separando **tokens de entrada** (o que você envia) e **tokens de saída** (o que o modelo gera). Geralmente a saída é mais cara.
4. **Cotas de uso**: planos gratuitos frequentemente limitam tokens por minuto ou por dia.
5. **Velocidade**: quanto mais tokens o modelo precisa gerar, mais tempo a resposta leva.

## Curiosidade: por que o modelo erra ao contar letras

Como o modelo enxerga **tokens**, e não letras individuais, tarefas como "quantas letras *r* existem na palavra *carro*?" ou "escreva esta palavra de trás para frente" podem dar errado. A palavra pode ter virado um único token, e o modelo não "vê" as letras separadas. Isso é uma limitação da representação, não falta de "inteligência".

## Exercício

Estime quantos tokens tem um relatório de **3.000 palavras em português**:

- Em inglês: 3.000 ÷ 0,75 = **4.000 tokens**.
- Em português, com cerca de 30% a mais: **≈ 5.200 tokens**.

Essa estimativa ajuda a saber se o texto cabe na janela de contexto e quanto ele vai consumir da sua cota.

## Pontos-chave

- Token é a unidade básica de texto para o modelo.
- Em inglês, **1.000 tokens ≈ 750 palavras**; em português, conte com mais tokens.
- Limites, custos e velocidade são medidos em tokens.`,
            },
            {
              title: "Janela de contexto: a memória de trabalho do modelo",
              type: "text",
              videoUrl: null,
              durationMin: 10,
              contentMd: `# Janela de contexto: a memória de trabalho do modelo

## Definição

A **janela de contexto** (*context window*) é a quantidade máxima de tokens que um modelo consegue considerar de uma só vez. Ela inclui **tudo**:

- as instruções de sistema;
- o histórico da conversa;
- documentos anexados ou colados;
- a pergunta atual;
- **e a própria resposta** que o modelo está gerando.

Pense na janela de contexto como a **memória de trabalho** do modelo: o que está dentro dela pode ser usado; o que ficou de fora, simplesmente não existe para ele naquele momento.

## Tamanhos típicos

Os tamanhos variam muito entre modelos: de alguns milhares de tokens em modelos menores ou mais antigos até centenas de milhares — e, em alguns modelos, mais de um milhão de tokens. Para ter uma referência, usando a regra de 750 palavras por 1.000 tokens (em inglês):

| Janela | Equivalente aproximado |
|---|---|
| 8.000 tokens | ~6.000 palavras (um artigo longo) |
| 128.000 tokens | ~96.000 palavras (um livro de tamanho médio) |
| 1.000.000 tokens | ~750.000 palavras (vários livros) |

## O modelo não tem memória entre conversas

Um ponto que confunde muitos iniciantes: **o LLM em si não guarda memória entre chamadas**. Em um chat, a sensação de continuidade existe porque o aplicativo **reenvia o histórico** da conversa a cada nova mensagem. Quando o histórico fica maior do que a janela, o aplicativo precisa descartar ou resumir mensagens antigas — e o modelo "esquece" o início da conversa.

Alguns produtos oferecem recursos de "memória" persistente, mas eles funcionam salvando informações fora do modelo e inserindo-as de volta no contexto quando necessário.

## "Perdido no meio"

Mesmo quando a informação cabe na janela, o modelo nem sempre a usa igualmente bem. Pesquisas descreveram o fenômeno conhecido como **"lost in the middle"** (perdido no meio): em contextos muito longos, informações posicionadas **no meio** tendem a ser aproveitadas com menos precisão do que as que estão **no início ou no fim**.

Consequências práticas:

- Coloque as **instruções mais importantes no início** e, se necessário, repita-as no fim.
- Não cole documentos inteiros se só um trecho é relevante.
- Prefira enviar **apenas o contexto necessário** para a tarefa.

## Estratégias quando o conteúdo não cabe

1. **Dividir e resumir** (*chunking*): quebrar o documento em partes, resumir cada uma e depois combinar os resumos.
2. **Selecionar trechos relevantes**: enviar somente as seções que respondem à pergunta. Sistemas de **RAG** (*Retrieval-Augmented Generation*) automatizam isso buscando os trechos mais relevantes antes de chamar o modelo.
3. **Começar uma conversa nova** com um resumo da anterior, em vez de arrastar um histórico enorme.

## Exemplo

Você cola um contrato de 60 páginas e, depois de 40 mensagens, pergunta sobre a cláusula 2. O modelo responde algo vago. Causa provável: o contrato e o histórico juntos ultrapassaram a janela, ou a cláusula ficou "perdida no meio". Solução: abrir um novo chat, colar apenas a cláusula 2 e fazer a pergunta.

## Pontos-chave

- A janela de contexto inclui entrada **e** saída.
- O modelo não lembra de nada fora da janela; o histórico é reenviado pelo aplicativo.
- Informações no meio de contextos longos podem ser ignoradas: seja seletivo.`,
            },
          ],
        },
        {
          title: "Como os modelos são construídos e usados",
          lessons: [
            {
              title: "Treinamento vs. inferência",
              type: "video",
              videoUrl: null,
              durationMin: 14,
              contentMd: `# Treinamento vs. inferência

*Transcrição e notas do vídeo.*

Todo modelo de IA passa por duas fases muito diferentes: **treinamento**, quando ele aprende, e **inferência**, quando ele é usado. Confundir as duas leva a expectativas erradas, como achar que o modelo "aprende" com cada conversa.

## Fase 1: treinamento

O treinamento é o processo de ajustar os **parâmetros** (ou **pesos**) do modelo para que ele fique bom em prever texto. No caso dos LLMs, ele costuma acontecer em etapas:

### 1. Pré-treinamento

- O modelo lê uma enorme coleção de textos e aprende a prever o próximo token.
- É a etapa mais cara: exige milhares de GPUs ou chips especializados trabalhando por semanas ou meses.
- O resultado é um **modelo base**, que sabe continuar textos, mas não necessariamente seguir instruções.

### 2. Ajuste fino (fine-tuning)

- O modelo base é treinado com exemplos de **instrução e resposta** ("Resuma este texto" → resumo adequado).
- Essa etapa, chamada de *instruction tuning* ou *supervised fine-tuning* (SFT), transforma o modelo em um assistente.

### 3. Alinhamento com preferências humanas

- Avaliadores comparam pares de respostas e indicam qual é melhor.
- Técnicas como **RLHF** (*Reinforcement Learning from Human Feedback*, aprendizado por reforço com feedback humano) usam essas preferências para tornar o modelo mais útil, honesto e seguro.

## A data de corte do conhecimento

Como o treinamento usa dados coletados até certo momento, todo modelo tem uma **data de corte** (*knowledge cutoff*). Fatos posteriores a ela são desconhecidos, a menos que sejam fornecidos no contexto ou que o modelo tenha acesso a uma ferramenta de busca. Se você pergunta sobre um evento recente e o modelo responde com confiança, desconfie.

## Fase 2: inferência

**Inferência** é o uso do modelo já treinado para gerar respostas. Quando você envia uma mensagem em um chat ou chama uma API, está fazendo inferência.

Características:

- **Os pesos não mudam.** O modelo não aprende permanentemente com sua conversa.
- O custo é medido **por requisição** (tokens processados), não em meses de computação.
- A qualidade depende do **prompt** e do **contexto** que você fornece.

## Comparação rápida

| | Treinamento | Inferência |
|---|---|---|
| Objetivo | Ajustar os pesos | Gerar respostas |
| Frequência | Raramente (uma vez por versão) | Milhões de vezes por dia |
| Custo | Altíssimo, concentrado | Baixo por chamada, contínuo |
| Quem faz | Laboratórios e empresas de IA | Qualquer usuário |
| Os pesos mudam? | Sim | Não |

## Três formas de "ensinar" algo novo ao modelo

1. **No prompt (aprendizado em contexto)**: incluir instruções e exemplos na própria mensagem. Rápido, barato, vale só para aquela conversa.
2. **RAG**: buscar documentos relevantes e inseri-los no contexto automaticamente. Bom para conhecimento que muda com frequência.
3. **Fine-tuning próprio**: treinar uma versão do modelo com seus exemplos. Útil para estilo ou formato muito específicos, mas exige dados e custo maiores.

Para a maioria das pessoas e empresas, a ordem recomendada é: **prompt → RAG → fine-tuning**, avançando só quando a etapa anterior não resolve.

## Resumo do vídeo

- Treinamento ajusta os pesos; inferência usa o modelo sem alterá-los.
- O treinamento de LLMs tem pré-treinamento, ajuste fino e alinhamento (como RLHF).
- Todo modelo tem uma data de corte de conhecimento.
- Para adicionar conhecimento, comece pelo prompt e pelo RAG.`,
            },
            {
              title: "Temperatura e parâmetros de geração",
              type: "text",
              videoUrl: null,
              durationMin: 9,
              contentMd: `# Temperatura e parâmetros de geração

Você já percebeu que a mesma pergunta pode gerar respostas diferentes? Isso acontece porque o modelo **sorteia** o próximo token entre os candidatos mais prováveis. Alguns parâmetros controlam esse sorteio.

## Temperatura

A **temperatura** controla o grau de aleatoriedade da escolha dos tokens.

- **Temperatura baixa (perto de 0)**: o modelo escolhe quase sempre o token mais provável. Respostas mais **previsíveis, consistentes e conservadoras**.
- **Temperatura alta (perto de 1 ou acima)**: tokens menos prováveis ganham chance. Respostas mais **variadas e criativas**, mas também mais propensas a erros e incoerências.

A faixa permitida depende do provedor; é comum ir de **0 a 1** ou de **0 a 2**.

### Exemplo

Prompt: *"Sugira um nome para uma cafeteria."*

| Temperatura | Respostas típicas |
|---|---|
| 0,0 | "Café Central", "Café Central", "Café Central" |
| 0,7 | "Grão Dourado", "Café da Esquina", "Aroma & Prosa" |
| 1,5 | "Nebulosa Torrada", "O Bule Errante", às vezes algo sem sentido |

Mesmo com temperatura 0, alguns sistemas podem apresentar pequenas variações por detalhes técnicos de execução; não trate "temperatura 0" como garantia absoluta de resposta idêntica.

## Top-p (amostragem por núcleo)

O **top-p** (*nucleus sampling*) limita o sorteio ao menor conjunto de tokens cuja probabilidade somada atinja **p**. Com **top-p = 0,9**, o modelo considera apenas os tokens que juntos somam 90% da probabilidade e descarta a "cauda" de opções improváveis.

## Top-k

O **top-k** limita o sorteio aos **k** tokens mais prováveis. Com **top-k = 40**, só os 40 melhores candidatos participam.

> Recomendação comum: ajuste **temperatura ou top-p**, não os dois ao mesmo tempo, para entender melhor o efeito de cada mudança.

## Máximo de tokens de saída

O parâmetro **max output tokens** define o tamanho máximo da resposta. Se for baixo demais, a resposta é cortada no meio. Ele **não** faz o modelo resumir melhor — apenas interrompe a geração. Para respostas curtas, peça isso no prompt ("responda em até 3 frases").

## Sequências de parada

**Stop sequences** são textos que, quando gerados, encerram a resposta. Por exemplo, definir "###" como sequência de parada faz o modelo parar assim que escrever "###".

## Qual configuração usar?

| Tarefa | Temperatura sugerida |
|---|---|
| Extração de dados, classificação, respostas factuais | 0 a 0,3 |
| Resumos, e-mails, explicações | 0,3 a 0,7 |
| Brainstorming, ficção, slogans | 0,7 a 1,0 |

Em interfaces de chat comuns você normalmente não controla esses parâmetros; eles aparecem em APIs e "playgrounds" de desenvolvedor. Ainda assim, entender a temperatura explica por que **regenerar uma resposta** produz versões diferentes — e por que vale pedir várias opções em tarefas criativas.

## Pontos-chave

- Temperatura baixa = consistência; temperatura alta = variedade.
- Top-p e top-k restringem o conjunto de tokens sorteados.
- Max output tokens corta a resposta; não a torna mais concisa.`,
            },
          ],
        },
        {
          title: "Limitações e uso responsável",
          lessons: [
            {
              title: "Alucinações: por que acontecem e como reduzir",
              type: "text",
              videoUrl: null,
              durationMin: 11,
              contentMd: `# Alucinações: por que acontecem e como reduzir

## Definição

**Alucinação** é quando um modelo de linguagem gera uma informação **falsa, inventada ou sem base**, mas apresentada de forma **fluente e confiante**. Exemplos comuns:

- citar um livro, artigo ou lei que não existe;
- inventar números, datas ou estatísticas;
- atribuir a uma pessoa uma frase que ela nunca disse;
- criar funções de programação ou parâmetros inexistentes;
- gerar links que levam a páginas que não existem.

## Por que acontece

1. **O objetivo é plausibilidade, não verdade.** O modelo foi treinado para prever o texto mais provável. Uma referência inventada pode "soar" tão provável quanto uma real.
2. **Lacunas no conhecimento.** Se o assunto é raro, muito específico ou posterior à data de corte, o modelo preenche o vazio com padrões genéricos.
3. **Pressão para responder.** Modelos tendem a dar alguma resposta em vez de dizer "não sei", especialmente quando o prompt pressupõe que a resposta existe ("Qual o artigo da lei X que trata de Y?").
4. **Contexto ambíguo ou insuficiente.** Sem as informações necessárias, o modelo adivinha.
5. **Temperatura alta.** Aumenta a chance de tokens improváveis — e de erros.

## Tipos de alucinação

| Tipo | Descrição | Exemplo |
|---|---|---|
| Factual | Fato falso sobre o mundo | "A Torre Eiffel fica em Lyon." |
| De fonte | Referência inexistente | Livro com título e autor inventados |
| De contexto (infidelidade) | Contradiz o documento fornecido | O resumo diz "lucro" quando o texto diz "prejuízo" |
| Lógica | Raciocínio com erro | Soma errada em um cálculo de várias etapas |

## Técnicas para reduzir

### 1. Forneça a fonte (ancoragem)
Cole o documento e peça: *"Responda **apenas** com base no texto abaixo."* Isso é chamado de **ancoragem** (*grounding*) e é o princípio por trás do RAG.

### 2. Dê permissão para não saber
Inclua: *"Se a informação não estiver no texto, responda 'não encontrei essa informação'."* Essa simples frase reduz bastante respostas inventadas.

### 3. Peça citações literais
*"Para cada afirmação, cite o trecho exato do documento entre aspas."* Citações literais podem ser conferidas rapidamente.

### 4. Reduza a temperatura
Em tarefas factuais, use temperatura baixa quando tiver esse controle.

### 5. Divida tarefas complexas
Problemas longos têm mais pontos de falha. Peça etapa por etapa e confira cada uma.

### 6. Verifique o que importa
Números, nomes, datas, citações jurídicas, doses de medicamentos e código que vai para produção **sempre** devem ser conferidos em fontes confiáveis.

## Exemplo de prompt resistente a alucinação

> Você vai responder perguntas sobre o regulamento interno abaixo.
> Regras: use somente o regulamento; cite o trecho literal que sustenta a resposta; se não houver trecho que responda, diga "o regulamento não trata disso".
> Regulamento: """ ... """
> Pergunta: Quantos dias de home office são permitidos por semana?

## Pontos-chave

- Alucinação é conteúdo falso apresentado com confiança.
- Ela nasce do objetivo de gerar texto **plausível**, não necessariamente **verdadeiro**.
- Ancoragem, permissão para dizer "não sei" e citações literais são as defesas mais eficazes.`,
            },
            {
              title: "Vieses, ética e limites da IA generativa",
              type: "video",
              videoUrl: null,
              durationMin: 13,
              contentMd: `# Vieses, ética e limites da IA generativa

*Transcrição e notas do vídeo.*

Usar IA de forma responsável exige conhecer seus limites técnicos e os riscos éticos. Nesta aula, organizamos esses pontos em cinco temas.

## 1. Vieses

Um **viés** é uma tendência sistemática nas respostas que favorece ou prejudica certos grupos ou pontos de vista. LLMs aprendem com textos humanos, e esses textos carregam estereótipos e desequilíbrios de representação.

Exemplos de como o viés aparece:

- associar profissões a gêneros ("o engenheiro… a enfermeira…");
- descrever melhor culturas mais representadas nos dados, como a anglófona, e de forma superficial outras culturas;
- avaliar de forma diferente currículos idênticos que mudam apenas o nome do candidato.

**Boa prática:** nunca use a IA como juiz final em decisões que afetam pessoas — contratação, crédito, avaliação acadêmica, saúde. Use-a como apoio e mantenha um **humano no circuito** (*human-in-the-loop*).

## 2. Privacidade

Tudo que você digita em um serviço de IA é enviado para servidores de terceiros. Dependendo dos termos de uso, os dados podem ser armazenados ou usados para melhorar modelos. No Brasil, a **LGPD** (Lei Geral de Proteção de Dados) regula o tratamento de dados pessoais, e compartilhar dados de clientes ou colegas sem base legal pode ser uma infração. O curso "Produtividade com IA no Dia a Dia" tem uma aula inteira sobre isso.

## 3. Propriedade intelectual e autoria

- Modelos podem reproduzir trechos parecidos com obras protegidas.
- A legislação sobre direitos autorais de conteúdo gerado por IA ainda está em evolução em muitos países.
- Em contextos acadêmicos e profissionais, **declare o uso de IA** quando as regras da instituição pedirem e nunca apresente texto gerado como pesquisa original sem revisão.

## 4. Desinformação e uso malicioso

A mesma ferramenta que escreve um bom e-mail pode gerar notícias falsas, golpes de *phishing* ou textos que imitam pessoas reais. Por isso, os modelos têm **salvaguardas** (recusam certos pedidos). Como usuário, desconfie de conteúdos muito convincentes sem fonte verificável.

## 5. Limites técnicos que você deve lembrar

| Limite | O que significa na prática |
|---|---|
| Data de corte | Não conhece eventos recentes sem uma ferramenta de busca |
| Alucinação | Pode inventar fatos com confiança |
| Matemática exata | Pode errar contas longas; prefira uma calculadora ou código |
| Contagem de letras | Enxerga tokens, não caracteres |
| Sem memória real | Não lembra conversas anteriores sem que o histórico seja reenviado |
| Bajulação (*sycophancy*) | Tende a concordar com o usuário, mesmo quando ele está errado |

A **bajulação** merece atenção: se você perguntar "Esse meu argumento está correto, né?", o modelo pode concordar só para agradar. Prefira perguntas neutras: "Quais são os pontos fortes e fracos deste argumento?"

## Um checklist ético de bolso

Antes de usar IA em uma tarefa, pergunte:

1. **Há dados pessoais ou confidenciais?** Se sim, anonimize ou não use.
2. **A decisão afeta pessoas?** Mantenha revisão humana.
3. **O resultado será publicado?** Verifique fatos e declare o uso de IA quando exigido.
4. **Eu conseguiria explicar e defender esse conteúdo?** Se não, ainda não está pronto.

## Resumo do vídeo

- Vieses vêm dos dados; mantenha humanos nas decisões sobre pessoas.
- Cuidado com dados pessoais (LGPD) e propriedade intelectual.
- Conheça os limites: data de corte, alucinação, contas, bajulação.
- Use o checklist ético antes de tarefas sensíveis.`,
            },
          ],
        },
      ],
    },

    // ============================================================
    // CURSO 2
    // ============================================================
    {
      slug: "prompting-na-pratica",
      title: "Prompting na Prática",
      summary:
        "Aprenda a estruturar prompts claros, usar exemplos, pedir raciocínio passo a passo e obter saídas em JSON.",
      descriptionMd: `Um bom prompt é a diferença entre uma resposta genérica e uma resposta que resolve seu problema. Neste curso você aprende a **anatomia de um prompt eficaz** — papel, tarefa, contexto, formato e exemplos — e pratica técnicas como **few-shot**, **raciocínio passo a passo** e **saída estruturada em JSON**.

Também ensinamos um **método de iteração** para melhorar prompts de forma sistemática e mostramos os **erros mais comuns** de iniciantes, com versões corrigidas lado a lado.`,
      level: "beginner",
      starterQuestions: [
        "Quais são os elementos de um bom prompt?",
        "O que é few-shot prompting e quantos exemplos devo usar?",
        "Como peço para o modelo responder em JSON de forma confiável?",
      ],
      modules: [
        {
          title: "Anatomia de um prompt",
          lessons: [
            {
              title: "Os elementos de um bom prompt",
              type: "video",
              videoUrl: null,
              durationMin: 12,
              contentMd: `# Os elementos de um bom prompt

*Transcrição e notas do vídeo.*

Um **prompt** é o texto que você envia ao modelo: a instrução, o contexto e qualquer material de apoio. Engenharia de prompt (*prompt engineering*) é a prática de escrever esses textos de forma que o modelo produza o resultado desejado com consistência.

## A regra de ouro

> Escreva para o modelo como você escreveria para um colega inteligente que **acabou de chegar** e não conhece nada do seu projeto.

O modelo não sabe quem você é, para quem é o texto, qual o objetivo nem o que você já tentou. Tudo isso precisa estar no prompt.

## Os seis elementos

Usamos neste curso o acrônimo **PTCFER** para lembrar os elementos:

| Elemento | Pergunta que responde | Exemplo |
|---|---|---|
| **P**apel | Quem o modelo deve ser? | "Você é um professor de matemática do ensino médio." |
| **T**arefa | O que exatamente fazer? | "Explique o que é uma função do 1º grau." |
| **C**ontexto | Qual a situação e o público? | "Para alunos de 14 anos com dificuldade em álgebra." |
| **F**ormato | Como a resposta deve vir? | "Em até 5 tópicos, com um exemplo numérico." |
| **E**xemplos | Como é uma boa resposta? | Um modelo de explicação anterior que funcionou. |
| **R**estrições | O que evitar? | "Não use a palavra 'coeficiente' sem defini-la." |

Nem todo prompt precisa dos seis. Para tarefas simples, **tarefa + formato** já resolvem. Para tarefas importantes ou repetidas, use todos.

## Antes e depois

**Prompt fraco:**

> Escreva um e-mail sobre a reunião.

**Prompt forte:**

> Você é assistente de uma gerente de projetos. Escreva um e-mail para a equipe de 6 pessoas informando que a reunião de planejamento mudou de terça para quinta-feira, às 14h, na sala 3. Motivo: conflito de agenda com o cliente. Tom: cordial e direto. Formato: assunto + corpo com no máximo 80 palavras. Não peça desculpas em excesso.

O segundo prompt elimina as adivinhações: o modelo sabe o remetente, o público, os fatos, o tom e o tamanho.

## Seja específico, não prolixo

Especificidade não é o mesmo que tamanho. Compare:

- Vago: "Faça um texto curto." → curto quanto?
- Específico: "Faça um texto de 3 frases."

- Vago: "Use um tom profissional."
- Específico: "Use o tom de um relatório para a diretoria: frases curtas, sem gírias, números em destaque."

## Diga o que fazer, não só o que evitar

Instruções positivas funcionam melhor do que listas de proibições. Em vez de "Não use jargão", prefira "Use palavras que um leitor leigo entenda; se precisar de um termo técnico, defina-o entre parênteses".

## Separe instruções de dados

Quando o prompt inclui um texto para ser processado, use **delimitadores** para separar o que é instrução do que é conteúdo: aspas triplas ("""), tags como <texto></texto> ou cabeçalhos em markdown. Isso evita que o modelo confunda o conteúdo com uma ordem.

> Resuma o texto entre as tags em 3 tópicos.
> <texto> ... </texto>

## Resumo do vídeo

- Escreva como se fosse para um colega recém-chegado.
- Use os elementos **PTCFER**: Papel, Tarefa, Contexto, Formato, Exemplos, Restrições.
- Prefira instruções específicas e positivas.
- Separe instruções de dados com delimitadores.`,
            },
            {
              title: "Papéis e instruções: sistema, usuário e assistente",
              type: "text",
              videoUrl: null,
              durationMin: 9,
              contentMd: `# Papéis e instruções: sistema, usuário e assistente

## As três vozes de uma conversa

Por trás de qualquer chat com IA, as mensagens são organizadas em **papéis** (*roles*):

| Papel | Quem escreve | Para que serve |
|---|---|---|
| **system** (sistema) | O desenvolvedor do aplicativo ou o usuário avançado | Define comportamento geral, regras, tom e limites durante toda a conversa |
| **user** (usuário) | Você | Faz pedidos e perguntas |
| **assistant** (assistente) | O modelo | Responde |

Em interfaces de chat comuns, a mensagem de sistema costuma ficar oculta ou aparecer como "instruções personalizadas". Em APIs, você a define explicitamente. Alguns provedores chamam esse campo de *system instruction*.

## O que colocar na mensagem de sistema

A mensagem de sistema é ideal para o que **não muda** de uma pergunta para outra:

- **Identidade e papel**: "Você é um tutor de programação para iniciantes."
- **Regras de comportamento**: "Nunca entregue a solução completa; dê dicas progressivas."
- **Tom e idioma**: "Responda sempre em português do Brasil, de forma amigável."
- **Formato padrão**: "Use markdown com títulos curtos."
- **Limites**: "Se a pergunta não for sobre programação, diga educadamente que não pode ajudar."

A mensagem do usuário, por sua vez, traz o pedido específico do momento.

## Atribuir um papel funciona?

Pedir ao modelo para "agir como" um especialista (*role prompting*) ajuda principalmente a definir **vocabulário, nível de profundidade e perspectiva**. Compare:

- "Explique inflação." → resposta genérica.
- "Você é um economista explicando inflação para um podcast de finanças pessoais voltado a jovens de 20 anos." → linguagem acessível, exemplos do cotidiano, foco prático.

Atenção: o papel **não dá ao modelo conhecimento que ele não tem**. Dizer "você é o maior especialista do mundo" não elimina alucinações.

## Instruções claras: o verbo é tudo

Comece a tarefa com um **verbo de ação específico**:

| Vago | Específico |
|---|---|
| "Fale sobre este texto" | "Liste os 3 argumentos principais deste texto" |
| "Veja meu código" | "Encontre bugs neste código e explique cada um" |
| "Melhore isso" | "Reescreva este parágrafo em linguagem simples, mantendo os dados" |

## Explique o porquê

Modelos seguem melhor instruções quando entendem a **motivação**. Em vez de "Não use listas", escreva: "Escreva em parágrafos corridos, porque este texto será lido em voz alta em um podcast". Com o motivo, o modelo generaliza: também evitará tabelas, símbolos e abreviações difíceis de ler em voz alta.

## Exemplo completo

**Sistema:**
> Você é um assistente de atendimento de uma livraria online fictícia chamada Página Viva. Responda em português, com tom gentil e frases curtas. Só responda sobre pedidos, entregas e trocas. Para outros assuntos, diga que não pode ajudar e sugira o e-mail de contato. Nunca invente prazos: se não souber, diga que vai verificar.

**Usuário:**
> Meu livro chegou com a capa rasgada. O que faço?

Com essa mensagem de sistema, cada resposta da conversa segue as mesmas regras, sem que o usuário precise repeti-las.

## Pontos-chave

- Sistema = regras permanentes; usuário = pedido atual.
- Papéis ajustam tom e perspectiva, mas não criam conhecimento.
- Comece com verbos de ação e explique o motivo das instruções.`,
            },
            {
              title: "Few-shot: ensinando com exemplos",
              type: "text",
              videoUrl: null,
              durationMin: 10,
              contentMd: `# Few-shot: ensinando com exemplos

## Zero-shot, one-shot e few-shot

Os termos descrevem **quantos exemplos** você inclui no prompt:

- **Zero-shot**: nenhum exemplo, só a instrução. "Classifique o sentimento desta frase."
- **One-shot**: um exemplo.
- **Few-shot**: alguns exemplos, normalmente **de 2 a 5**.

Essa capacidade de aprender o padrão a partir de exemplos no próprio prompt se chama **aprendizado em contexto** (*in-context learning*). Os pesos do modelo não mudam: ele apenas imita o padrão que vê.

## Quando usar few-shot

Use exemplos quando for difícil **descrever** o que você quer, mas fácil **mostrar**:

- um formato de saída específico;
- um tom de voz particular (por exemplo, o estilo da sua marca);
- critérios de classificação com casos ambíguos;
- conversão entre formatos (texto livre → tabela).

## Exemplo: classificação de chamados

> Classifique cada chamado de suporte em uma categoria: **Financeiro**, **Técnico** ou **Conta**.
>
> Chamado: "Fui cobrado duas vezes este mês."
> Categoria: Financeiro
>
> Chamado: "O aplicativo fecha sozinho quando abro a câmera."
> Categoria: Técnico
>
> Chamado: "Quero trocar o e-mail de login."
> Categoria: Conta
>
> Chamado: "Não consigo baixar a nota fiscal da última compra."
> Categoria:

O modelo completa com uma única palavra no mesmo formato. Sem os exemplos, ele poderia responder com uma frase inteira ou inventar categorias novas.

## Boas práticas para escolher exemplos

1. **Diversidade**: cubra casos diferentes, inclusive os difíceis. Se todos os exemplos forem "Financeiro", o modelo vai pender para essa categoria.
2. **Equilíbrio**: mantenha proporções parecidas entre as classes.
3. **Consistência**: use exatamente o mesmo formato em todos os exemplos (mesmos rótulos, mesma pontuação).
4. **Qualidade**: o modelo copia também os defeitos. Um erro de português no exemplo pode reaparecer na resposta.
5. **Ordem**: varie a ordem das classes; o último exemplo tende a ter influência maior.
6. **Delimite**: marque claramente onde começa e termina cada exemplo, por exemplo com tags <exemplo></exemplo>.

## Quantos exemplos?

Na maioria dos casos, **3 a 5 exemplos bem escolhidos** dão bom resultado. Mais exemplos consomem tokens da janela de contexto e nem sempre melhoram a resposta. Se precisar de dezenas de exemplos para chegar ao comportamento desejado, considere revisar a instrução ou, em casos extremos, um ajuste fino (*fine-tuning*).

## Cuidado com a cópia excessiva

Exemplos muito parecidos entre si fazem o modelo **copiar detalhes** que você não queria — o mesmo comprimento, as mesmas palavras de abertura. Se você pede slogans e todos os exemplos começam com "Seu", as respostas também começarão. Varie a forma dos exemplos ou diga explicitamente: "os exemplos ilustram o tom, não a estrutura".

## Few-shot + instrução

Exemplos não substituem instruções; eles se complementam. A estrutura recomendada é:

1. Instrução clara da tarefa.
2. Definições ou critérios (se houver).
3. Exemplos.
4. O novo caso a resolver.

## Pontos-chave

- Few-shot = incluir de 2 a 5 exemplos no prompt.
- Funciona por aprendizado em contexto, sem alterar o modelo.
- Escolha exemplos diversos, equilibrados, consistentes e corretos.`,
            },
          ],
        },
        {
          title: "Técnicas para respostas melhores",
          lessons: [
            {
              title: "Pedindo raciocínio passo a passo",
              type: "text",
              videoUrl: null,
              durationMin: 10,
              contentMd: `# Pedindo raciocínio passo a passo

## A ideia

Em problemas que exigem várias etapas — contas, lógica, planejamento, análise de trade-offs —, os modelos acertam mais quando **escrevem o raciocínio antes da resposta final**. Essa técnica ficou conhecida como **Chain-of-Thought** (CoT), ou **cadeia de pensamento**.

O motivo está em como o LLM funciona: ele gera um token por vez, e cada token "vê" os anteriores. Quando os passos intermediários são escritos, eles passam a fazer parte do contexto e servem de apoio para os próximos passos. Pular direto para a resposta obriga o modelo a "fazer a conta de cabeça" em um único token.

## Três formas de pedir

### 1. Zero-shot CoT
Basta adicionar uma frase como **"Pense passo a passo"** ou **"Vamos resolver por etapas"**. É a forma mais simples e já melhora muitos problemas de raciocínio.

### 2. Passos guiados
Você define as etapas:

> Analise a proposta abaixo seguindo estes passos:
> 1. Liste os custos mencionados.
> 2. Calcule o custo total mensal.
> 3. Compare com o orçamento de R$ 5.000.
> 4. Dê uma recomendação final em uma frase.

### 3. Few-shot CoT
Você mostra exemplos de problemas **já resolvidos com o raciocínio escrito**, e o modelo imita o padrão.

## Exemplo

**Sem raciocínio:**
> Uma loja vende canetas a R$ 3 cada, com desconto de 20% para compras acima de 10 unidades. Quanto custam 15 canetas? Responda só o número.

O modelo pode errar ao aplicar o desconto.

**Com raciocínio:**
> (mesmo problema) Pense passo a passo e mostre as contas antes da resposta final.

Resposta esperada:
1. Preço sem desconto: 15 × R$ 3 = R$ 45.
2. 15 é maior que 10, então há desconto de 20%.
3. Desconto: 20% de R$ 45 = R$ 9.
4. **Total: R$ 36.**

## Separando raciocínio e resposta

Quando você só precisa da resposta final (por exemplo, para colar em uma planilha), peça para o modelo usar **seções separadas**:

> Escreva seu raciocínio entre <raciocinio></raciocinio> e a resposta final entre <resposta></resposta>.

Assim você confere o raciocínio quando quiser e extrai só a resposta quando precisar.

## Modelos de raciocínio

Alguns modelos mais recentes já fazem esse processo internamente: são chamados de **modelos de raciocínio** (*reasoning models*) e "pensam" antes de responder, às vezes mostrando um resumo desse pensamento. Com eles, pedir "pense passo a passo" é menos necessário, mas **definir as etapas da análise** e **pedir verificação** continua útil.

## Quando *não* usar

- Tarefas simples e diretas (traduzir uma frase, corrigir ortografia): o raciocínio só aumenta o tamanho e o tempo da resposta.
- Quando a velocidade importa mais que a precisão.

## Peça autoverificação

Uma extensão útil: depois da resposta, peça **"Revise suas contas e confirme se a resposta está correta"**. Isso nem sempre corrige erros, mas frequentemente revela inconsistências. Lembre-se: o raciocínio escrito pode parecer convincente e ainda assim conter erros — confira as etapas críticas.

## Pontos-chave

- Escrever passos intermediários melhora problemas de várias etapas.
- "Pense passo a passo" é a forma mais simples (zero-shot CoT).
- Use tags para separar raciocínio da resposta final.
- Não use em tarefas triviais.`,
            },
            {
              title: "Saída estruturada: obtendo respostas em JSON",
              type: "video",
              videoUrl: null,
              durationMin: 14,
              contentMd: `# Saída estruturada: obtendo respostas em JSON

*Transcrição e notas do vídeo.*

Quando a resposta da IA vai ser usada por outro programa — uma planilha, um banco de dados, uma automação —, texto livre não serve. Precisamos de **saída estruturada**, e o formato mais comum é o **JSON** (*JavaScript Object Notation*).

## O que é JSON

JSON é um formato de texto para representar dados com **chaves e valores**:

\`\`\`json
{
  "nome": "Ana Souza",
  "idade": 29,
  "cidade": "Recife",
  "interesses": ["dados", "fotografia"],
  "ativo": true
}
\`\`\`

Regras básicas: chaves sempre entre **aspas duplas**; textos entre aspas duplas; números e booleanos (true/false) sem aspas; listas entre colchetes; sem vírgula depois do último item.

## Técnica 1: descrever o esquema no prompt

> Extraia os dados do e-mail abaixo e responda **somente** com um JSON válido, sem texto antes ou depois, seguindo exatamente este formato:
>
> { "cliente": string, "produto": string, "quantidade": number, "urgente": boolean }
>
> Se algum campo não estiver no e-mail, use null.

Pontos importantes desse prompt:

1. **"Somente JSON, sem texto antes ou depois"** — evita frases como "Claro! Aqui está:".
2. **Esquema explícito** com nomes e tipos dos campos.
3. **Regra para dados ausentes** (null) — evita que o modelo invente valores.

## Técnica 2: dar um exemplo (few-shot)

Mostrar um par entrada → JSON é ainda mais eficaz:

> Entrada: "Oi, aqui é o Carlos da Padaria Sol. Preciso de 30 caixas de guardanapo até amanhã!"
> Saída: { "cliente": "Padaria Sol", "produto": "caixa de guardanapo", "quantidade": 30, "urgente": true }

## Técnica 3: modo JSON e esquemas nativos

Muitas APIs oferecem um **modo de saída estruturada**: você envia um **JSON Schema** (uma especificação formal dos campos e tipos) e a API garante que a resposta respeite esse formato. Em bibliotecas para desenvolvedores, é comum descrever esse esquema com ferramentas de validação como Zod (JavaScript/TypeScript) ou Pydantic (Python). Quando disponível, essa é a opção **mais confiável**, porque a restrição é aplicada na geração, não apenas pedida no texto.

## Validação: confie, mas verifique

Mesmo com boas instruções, valide sempre a resposta:

- **O JSON é válido?** Tente fazer o *parse*; se falhar, reenvie pedindo correção.
- **Os campos estão todos lá e com o tipo certo?** Um validador de esquema resolve.
- **Os valores fazem sentido?** Quantidade negativa ou data impossível indicam erro de extração.

Uma estratégia comum é: validar → se falhar, reenviar ao modelo com a mensagem de erro → aceitar no máximo 2 ou 3 tentativas.

## Erros comuns

| Erro | Causa | Solução |
|---|---|---|
| Texto antes do JSON | Prompt não proibiu | "Responda apenas com JSON" |
| Bloco de código em volta do JSON | Hábito de formatação do modelo | Remover a marcação antes do parse ou usar modo JSON |
| Campos inventados | Esquema vago | Listar campos e proibir extras |
| Valores inventados | Falta regra para ausência | "Use null quando não houver" |
| Vírgula sobrando | Geração livre | Modo estruturado nativo |

## Outros formatos estruturados

JSON é o padrão para máquinas, mas para pessoas outros formatos funcionam bem: **tabelas em markdown** para comparações, **CSV** para colar em planilhas e **listas numeradas** para passos.

## Resumo do vídeo

- Saída estruturada permite que a resposta seja usada por programas.
- Descreva o esquema, proíba texto extra e defina regra para campos ausentes.
- Prefira o modo estruturado nativo da API quando existir.
- Sempre valide o resultado.`,
            },
          ],
        },
        {
          title: "Iteração e erros comuns",
          lessons: [
            {
              title: "Iterando sobre prompts: um método em 5 passos",
              type: "text",
              videoUrl: null,
              durationMin: 10,
              contentMd: `# Iterando sobre prompts: um método em 5 passos

Raramente o primeiro prompt é o melhor. Profissionais tratam prompts como **rascunhos que se testam e se refinam**. Esta aula apresenta um método simples para fazer isso de forma organizada.

## O método DTAAR

### 1. Defina o sucesso
Antes de escrever, descreva como é uma **boa resposta**. Critérios concretos:

- "O resumo tem no máximo 100 palavras."
- "Menciona os três números do relatório."
- "Usa linguagem que um cliente leigo entende."

Sem critérios, você não sabe se a nova versão é melhor ou só diferente.

### 2. Teste com casos variados
Separe de **3 a 5 entradas de teste** representativas, incluindo pelo menos um caso difícil (texto muito longo, informação ausente, linguagem ambígua). Um prompt que funciona em um exemplo pode falhar em outros.

### 3. Analise as falhas
Leia as respostas e anote **o que** falhou e **por quê**:

| Falha observada | Causa provável |
|---|---|
| Resposta longa demais | Limite de tamanho não especificado |
| Tom formal demais | Público não descrito |
| Inventou dados | Faltou "use só o texto fornecido" |
| Ignorou uma instrução | Instrução enterrada no meio de um prompt longo |
| Formato inconsistente | Faltou exemplo |

### 4. Ajuste uma coisa por vez
Mude **uma variável por iteração**. Se você alterar papel, formato e exemplos de uma vez, não saberá qual mudança ajudou (ou atrapalhou).

### 5. Registre as versões
Guarde cada versão com um número e uma nota curta: "v3 — adicionado limite de 100 palavras; corrigiu tamanho, mas tom ainda formal". Isso permite voltar atrás e acumular aprendizado.

## Exemplo de iteração

**Objetivo:** resumir avaliações de clientes para a equipe de produto.

- **v1:** "Resuma estas avaliações." → resumo genérico, sem prioridades.
- **v2:** "Resuma estas avaliações em 5 tópicos, destacando reclamações." → melhor, mas mistura elogios e críticas.
- **v3:** acrescentado o formato "duas seções: Problemas (ordenados por frequência) e Elogios". → claro, mas sem números.
- **v4:** acrescentado "indique quantas avaliações mencionam cada problema". → atende aos critérios.

Cada versão mudou **um aspecto** e foi testada nas mesmas avaliações.

## Técnicas de ajuste úteis

- **Mover instruções importantes** para o início ou repeti-las no fim.
- **Adicionar um exemplo** quando o formato não sai como esperado.
- **Dividir a tarefa** em duas chamadas (por exemplo: primeiro extrair, depois resumir). Isso se chama **encadeamento de prompts** (*prompt chaining*).
- **Pedir ao próprio modelo** sugestões: "Este prompt gerou respostas longas demais. Como você o reescreveria?" A IA é uma boa parceira para melhorar prompts, mas teste a sugestão antes de adotá-la.

## Quando parar

Pare de iterar quando o prompt atende aos critérios em **todos os casos de teste**. Perfeição absoluta não existe; buscar a última gota de qualidade costuma custar mais tempo do que economiza. Se a tarefa for repetida com frequência, salve o prompt final em uma **biblioteca de prompts** (tema do curso "Produtividade com IA no Dia a Dia").

## Pontos-chave

- Defina critérios, teste com vários casos, analise, ajuste uma coisa por vez, registre.
- Encadear prompts simples costuma funcionar melhor do que um prompt gigante.
- Pare quando os critérios forem atendidos em todos os testes.`,
            },
            {
              title: "Erros comuns de prompting e como corrigi-los",
              type: "video",
              videoUrl: null,
              durationMin: 11,
              contentMd: `# Erros comuns de prompting e como corrigi-los

*Transcrição e notas do vídeo.*

Neste vídeo, vemos os oito erros que mais aparecem em prompts de iniciantes, cada um com uma versão corrigida.

## 1. Pedido vago

- Errado: "Me fale sobre marketing."
- Certo: "Explique em 5 tópicos como uma loja de bairro pode usar o Instagram para atrair clientes, com um exemplo de post para cada tópico."

**Regra:** diga o quê, para quem, em que formato e com que tamanho.

## 2. Falta de contexto

- Errado: "Revise este texto." (sem dizer para que serve)
- Certo: "Revise este texto, que será enviado a um cliente que reclamou de atraso. Objetivo: soar empático e propor uma solução. Mantenha os fatos."

O modelo não adivinha o objetivo; sem ele, faz uma revisão genérica.

## 3. Várias tarefas misturadas

- Errado: "Traduza, resuma, crie um título, sugira hashtags e corrija a gramática deste texto."
- Certo: separar em etapas numeradas ou em prompts encadeados.

Muitas tarefas em uma única frase aumentam a chance de alguma ser esquecida.

## 4. Pergunta que induz a resposta

- Errado: "Esse plano está ótimo, né?"
- Certo: "Avalie este plano: liste 3 pontos fortes, 3 riscos e uma sugestão de melhoria."

Modelos tendem à **bajulação** (*sycophancy*): concordam com a premissa do usuário. Perguntas neutras geram análises mais honestas.

## 5. Pedir fatos sem fonte

- Errado: "Quais são as estatísticas de desemprego deste mês?"
- Certo: colar o relatório oficial e pedir: "Com base apenas neste relatório, qual foi a taxa de desemprego? Cite o trecho."

Fatos recentes ou muito específicos são terreno fértil para alucinação.

## 6. Instruções contraditórias

- Errado: "Seja extremamente detalhado. Responda em no máximo 50 palavras."
- Certo: escolher a prioridade: "Responda em até 50 palavras, priorizando os dois pontos mais importantes."

Diante de contradições, o modelo escolhe uma das instruções de forma imprevisível.

## 7. Abandonar após a primeira resposta

Muita gente desiste quando a primeira resposta não é boa. O chat permite **refinar**:

- "Ficou formal demais; reescreva como se fosse uma mensagem de WhatsApp para um colega."
- "Ótimo, agora corte pela metade."
- "O terceiro tópico está errado: o prazo é de 30 dias, não 15. Corrija."

Feedback específico funciona melhor do que "não gostei, tente de novo".

## 8. Conversa longa demais

Depois de dezenas de mensagens, o histórico pode ultrapassar a janela de contexto ou confundir o modelo com instruções antigas. **Solução:** peça um resumo do que foi decidido e comece uma conversa nova a partir dele.

## Tabela de diagnóstico rápido

| Sintoma | Erro provável | Correção |
|---|---|---|
| Resposta genérica | 1 ou 2 | Adicionar público, objetivo, formato |
| Parte do pedido ignorada | 3 | Numerar etapas ou dividir |
| Concordância fácil demais | 4 | Pergunta neutra, pedir prós e contras |
| Dados inventados | 5 | Fornecer fonte e pedir citação |
| Resultado oscilante | 6 | Remover contradições |
| Modelo "esquece" regras | 8 | Nova conversa com resumo |

## Resumo do vídeo

- Especifique objetivo, público, formato e tamanho.
- Uma tarefa por etapa; perguntas neutras; fatos com fonte.
- Refine com feedback específico e recomece conversas longas demais.`,
            },
          ],
        },
      ],
    },

    // ============================================================
    // CURSO 3
    // ============================================================
    {
      slug: "produtividade-com-ia-no-dia-a-dia",
      title: "Produtividade com IA no Dia a Dia",
      summary:
        "Use IA para resumir, escrever, gerar ideias e estudar — com segurança, verificação e fluxos pessoais que economizam tempo.",
      descriptionMd: `Este curso é sobre aplicar IA generativa às tarefas que você já faz todos os dias: **resumir** documentos e reuniões, **escrever e revisar** textos, fazer **brainstorming** e **estudar** de forma mais eficiente.

Mas produtividade sem cuidado vira risco. Por isso, você também aprende a **proteger dados sensíveis**, a **verificar respostas** antes de usá-las e, por fim, a montar um **fluxo de trabalho pessoal** com uma biblioteca de prompts reutilizáveis.`,
      level: "beginner",
      starterQuestions: [
        "Que tipo de informação nunca devo colar em uma ferramenta de IA?",
        "Como usar IA para estudar sem deixar de aprender de verdade?",
        "Qual é um bom prompt para resumir uma reunião?",
      ],
      modules: [
        {
          title: "Tarefas do dia a dia",
          lessons: [
            {
              title: "Resumindo textos, reuniões e documentos",
              type: "video",
              videoUrl: null,
              durationMin: 11,
              contentMd: `# Resumindo textos, reuniões e documentos

*Transcrição e notas do vídeo.*

Resumir é uma das tarefas em que a IA generativa mais economiza tempo. Mas existe diferença entre um resumo **útil** e um resumo genérico. A chave é dizer **para quê** e **para quem** é o resumo.

## Três tipos de resumo

| Tipo | Para que serve | Exemplo de pedido |
|---|---|---|
| **Executivo** | Decidir rápido | "Resuma em 3 frases para a diretoria: problema, impacto e recomendação." |
| **Por tópicos** | Ter uma visão geral | "Liste os 5 pontos principais em tópicos de até 15 palavras." |
| **Orientado a ação** | Saber o que fazer | "Extraia apenas decisões, tarefas, responsáveis e prazos." |

## O prompt de resumo em 4 partes

1. **Público**: quem vai ler?
2. **Objetivo**: decidir, estudar, repassar, arquivar?
3. **Formato e tamanho**: número de tópicos ou palavras.
4. **Fidelidade**: "use apenas informações do texto; não acrescente opiniões".

Exemplo:

> Resuma o artigo abaixo para um colega que vai apresentá-lo amanhã em 5 minutos. Formato: uma frase com a ideia central + 4 tópicos com os argumentos principais + 1 tópico com as limitações citadas pelo autor. Use apenas o que está no texto.

## Resumindo reuniões

Se você tem a transcrição de uma reunião (gerada pela ferramenta de videochamada, por exemplo), um prompt eficaz é:

> A partir da transcrição abaixo, produza uma ata com:
> 1. Contexto (1 frase)
> 2. Decisões tomadas
> 3. Tarefas — tabela com: tarefa | responsável | prazo
> 4. Pendências sem responsável definido
> Se um prazo ou responsável não foi mencionado, escreva "não definido". Não invente.

A frase final é importante: sem ela, o modelo pode **preencher lacunas** com prazos e nomes plausíveis, mas falsos.

## Documentos longos

Quando o documento é maior que a janela de contexto, ou quando a qualidade cai, use a técnica de **resumo em etapas**:

1. Divida o documento por capítulos ou seções.
2. Resuma cada parte separadamente.
3. Peça um resumo final a partir dos resumos parciais.

Essa abordagem também ajuda a evitar o problema de informações "perdidas no meio" de contextos longos.

## Riscos do resumo

- **Omissão**: o resumo pode deixar de fora um detalhe crucial (uma exceção em um contrato, por exemplo).
- **Distorção**: pode inverter uma relação ("A causou B" vira "B causou A") ou suavizar uma conclusão.
- **Mistura**: pode incluir conhecimento geral do modelo como se estivesse no texto.

**Defesa:** para documentos importantes, peça **citações literais** que sustentem cada ponto ("ao lado de cada tópico, cite entre aspas a frase do texto que o sustenta") e leia o original nas partes críticas.

## Resumo do vídeo

- Diga público, objetivo, formato e regra de fidelidade.
- Para reuniões, peça decisões, tarefas, responsáveis e prazos — e "não definido" quando faltar.
- Documentos longos: resuma por partes e depois combine.
- Para textos críticos, peça citações literais e confira.`,
            },
            {
              title: "Escrevendo e revisando com IA",
              type: "text",
              videoUrl: null,
              durationMin: 10,
              contentMd: `# Escrevendo e revisando com IA

A IA pode ajudar em **todas as etapas da escrita**: planejar, rascunhar, revisar e adaptar. O segredo é usá-la como **coautora**, não como substituta da sua voz e do seu julgamento.

## As quatro etapas

### 1. Planejar
Antes de escrever, peça uma estrutura:

> Vou escrever um post de blog de 800 palavras sobre como organizar finanças pessoais para quem acabou de conseguir o primeiro emprego. Sugira 3 estruturas diferentes de tópicos, cada uma com um ângulo distinto.

Escolher entre opções é mais rápido do que criar do zero.

### 2. Rascunhar
Forneça **seus pontos**, não só o tema. Quanto mais material seu, mais o texto soa como você:

> Escreva um rascunho usando estes pontos: (1) comecei a anotar gastos num caderno; (2) descobri que gastava 30% com delivery; (3) criei a regra de cozinhar 4 vezes por semana. Tom: conversa com um amigo.

### 3. Revisar
Peça revisões **específicas** em vez de "melhore o texto":

| Tipo de revisão | Prompt |
|---|---|
| Gramática e ortografia | "Corrija apenas erros gramaticais e ortográficos. Não mude o estilo. Liste as alterações." |
| Clareza | "Aponte frases longas ou confusas e sugira versões mais simples." |
| Concisão | "Reduza o texto em 30% sem perder informações." |
| Tom | "Este e-mail parece agressivo? Reescreva mantendo a firmeza, mas com cordialidade." |
| Estrutura | "A ordem dos argumentos faz sentido? Sugira uma reorganização." |

Pedir para **listar as alterações** ajuda a aprender e evita mudanças indesejadas passarem despercebidas.

### 4. Adaptar
Transforme um texto em outros formatos:

- relatório → e-mail de 5 linhas;
- artigo → roteiro de vídeo de 2 minutos;
- texto técnico → explicação para leigos;
- português → inglês, mantendo termos técnicos.

## Mantendo sua voz

Textos gerados sem orientação costumam soar genéricos: frases feitas, adjetivos em excesso, estrutura previsível. Para evitar:

1. **Dê amostras do seu estilo**: cole 2 ou 3 textos seus e peça "escreva no mesmo estilo".
2. **Crie um guia de estilo pessoal**: "frases curtas, voz ativa, sem jargão corporativo, nada de exclamações".
3. **Edite sempre o resultado**: o rascunho da IA é ponto de partida, não versão final.

## Exemplo: e-mail difícil

**Situação:** recusar um pedido de prazo de um cliente.

> Escreva um e-mail recusando o pedido de antecipar a entrega de 20 para 10 de março. Motivo: a equipe precisa de tempo para os testes de qualidade. Ofereça uma alternativa: entregar uma prévia parcial no dia 10. Tom: profissional e empático. Máximo de 120 palavras.

O prompt tem fatos, motivo, alternativa, tom e tamanho — e o resultado precisa de poucos ajustes.

## Cuidados

- **Fatos**: confira dados, nomes e datas que a IA incluir; ela pode acrescentar detalhes que você não forneceu.
- **Transparência**: em contextos acadêmicos e em algumas empresas, há regras sobre declarar o uso de IA. Conheça e siga as regras do seu contexto.
- **Responsabilidade**: o texto enviado com seu nome é responsabilidade sua, não da ferramenta.

## Pontos-chave

- Use a IA para planejar, rascunhar, revisar e adaptar.
- Forneça seus próprios pontos e amostras de estilo.
- Peça revisões específicas e a lista de alterações.`,
            },
            {
              title: "Brainstorming e geração de ideias",
              type: "text",
              videoUrl: null,
              durationMin: 9,
              contentMd: `# Brainstorming e geração de ideias

A IA é uma parceira de brainstorming incansável: gera dezenas de ideias em segundos, não se cansa e não se ofende quando você descarta tudo. Mas, sem técnica, as ideias tendem a ser **óbvias e repetitivas**. Esta aula mostra como extrair ideias realmente úteis.

## Princípio 1: quantidade primeiro, depois qualidade

Separe as fases:

1. **Divergir**: gerar muitas ideias sem julgamento.
2. **Convergir**: filtrar, agrupar e escolher.

> Fase 1: Liste 20 ideias de nomes para um podcast sobre carreira em tecnologia para mulheres. Inclua ideias seguras e algumas ousadas.
> Fase 2: Das 20, escolha as 5 mais memoráveis e explique o critério.

Pedir um número alto (15, 20, 30) força o modelo a sair das primeiras respostas, que costumam ser as mais previsíveis.

## Princípio 2: dê restrições

Restrições estimulam a criatividade. Compare:

- "Ideias de presente para minha mãe." → genérico.
- "Ideias de presente para minha mãe, 62 anos, que adora jardinagem e acabou de se mudar para um apartamento sem varanda. Orçamento até R$ 150." → ideias específicas e úteis.

## Técnicas de brainstorming com IA

### SCAMPER
Peça para aplicar cada letra a um produto ou processo: **S**ubstituir, **C**ombinar, **A**daptar, **M**odificar, **P**ropor outros usos, **E**liminar, **R**eorganizar.

> Aplique o método SCAMPER ao serviço de entrega de marmitas de uma pequena empresa. Uma ideia para cada letra.

### Múltiplas perspectivas
> Gere ideias para aumentar a participação em reuniões de equipe sob 4 perspectivas: um gestor, um estagiário, um profissional remoto e um especialista em psicologia organizacional.

### Inversão
> Liste 10 formas de garantir que um evento de lançamento seja um **fracasso total**. Depois, inverta cada uma em uma recomendação.

Pensar no oposto revela riscos que passariam despercebidos.

### Advogado do diabo
> Esta é minha ideia de negócio: [descrição]. Faça o papel de um investidor cético e liste as 5 objeções mais fortes.

Essa técnica combate a tendência dos modelos de concordar com o usuário (bajulação).

## Princípio 3: itere sobre as melhores

Escolha 2 ou 3 ideias e aprofunde:

> Desenvolva a ideia 7: público-alvo, como funcionaria na prática, custo inicial estimado em faixas (baixo/médio/alto) e principal risco.

## Use temperatura e variações a seu favor

Em tarefas criativas, **regenerar** a resposta ou pedir "mais 10 ideias diferentes das anteriores" aproveita a aleatoriedade do modelo. Se você usa uma API ou playground, uma temperatura entre 0,7 e 1,0 favorece variedade.

## Cuidados

- A IA pode sugerir nomes ou slogans **já registrados** por outras empresas. Antes de usar comercialmente, pesquise e verifique marcas registradas.
- Ideias geradas são **ponto de partida**: o contexto real (orçamento, equipe, clientes) é você quem conhece.

## Pontos-chave

- Separe divergir (muitas ideias) de convergir (escolher).
- Peça números altos e dê restrições concretas.
- Use SCAMPER, perspectivas, inversão e advogado do diabo.`,
            },
          ],
        },
        {
          title: "Estudar e verificar",
          lessons: [
            {
              title: "Estudando com IA sem terceirizar o aprendizado",
              type: "text",
              videoUrl: null,
              durationMin: 11,
              contentMd: `# Estudando com IA sem terceirizar o aprendizado

A IA pode ser a melhor ferramenta de estudo que você já teve — ou a forma mais rápida de **parecer** que aprendeu sem ter aprendido. A diferença está em usá-la para **pensar mais**, e não para pensar menos.

## O risco: a ilusão de competência

Ler uma explicação clara dá a sensação de que entendemos. Mas reconhecer uma ideia não é o mesmo que conseguir **lembrar e aplicar** essa ideia. A psicologia cognitiva chama esse efeito de **ilusão de competência**. Se a IA faz todos os exercícios por você, essa ilusão fica ainda mais forte.

## Técnicas de estudo apoiadas por evidências — com IA

### 1. Prática de recuperação (*retrieval practice*)
Testar a memória fortalece o aprendizado mais do que reler. Use a IA como **examinadora**:

> Sou estudante de biologia do ensino médio. Faça 5 perguntas sobre fotossíntese, **uma de cada vez**. Espere minha resposta antes de corrigir e explicar.

### 2. Repetição espaçada
Revisar o conteúdo em intervalos crescentes (1 dia, 3 dias, 1 semana, 2 semanas) combate o esquecimento. Peça à IA para gerar **flashcards** no formato pergunta/resposta e importe-os em um aplicativo de repetição espaçada:

> Crie 15 flashcards sobre a Revolução Francesa em formato de tabela: pergunta | resposta (até 20 palavras).

### 3. Técnica Feynman
Explique o assunto com suas palavras, como se ensinasse uma criança, e identifique onde você trava. Com IA:

> Vou explicar o que é juros compostos. Aponte erros, lacunas e partes vagas da minha explicação, sem reescrevê-la por mim.

### 4. Elaboração e exemplos
Peça analogias e exemplos do seu cotidiano:

> Explique o conceito de oferta e demanda usando como exemplo o preço de ingressos de shows.

### 5. Intercalação
Misture tipos de problema em vez de fazer 20 exercícios iguais seguidos:

> Crie 6 exercícios de matemática misturando porcentagem, regra de três e frações, sem indicar qual técnica usar em cada um.

## O modo tutor

Em vez de pedir a resposta, peça para ser **guiado**:

> Atue como tutor socrático. Estou resolvendo este exercício: [enunciado]. Não me dê a resposta. Faça perguntas que me levem a descobrir o próximo passo. Se eu errar, dê uma dica, não a solução.

Esse formato preserva o esforço mental que gera aprendizado.

## Um roteiro de sessão de estudo de 45 minutos

| Tempo | Atividade |
|---|---|
| 0–10 min | Ler o material original (livro, aula) |
| 10–20 min | Explicar com suas palavras e pedir feedback (Feynman) |
| 20–35 min | Quiz de recuperação com a IA, uma pergunta por vez |
| 35–40 min | Gerar flashcards dos pontos em que errou |
| 40–45 min | Anotar dúvidas para conferir em fonte confiável |

## Cuidados

- **Verifique** explicações em materiais confiáveis: a IA pode errar com confiança, especialmente em temas avançados ou muito específicos.
- **Prefira enviar o material da sua disciplina** e pedir explicações baseadas nele, o que reduz alucinações e alinha com o que será cobrado.
- **Respeite as regras** da sua instituição sobre uso de IA em trabalhos e provas.

## Pontos-chave

- Use a IA para testar, questionar e dar feedback — não para fazer por você.
- Prática de recuperação, repetição espaçada e técnica Feynman funcionam muito bem com IA.
- O modo tutor socrático preserva o esforço que gera aprendizado.`,
            },
            {
              title: "Verificando respostas: o método CONFERE",
              type: "video",
              videoUrl: null,
              durationMin: 12,
              contentMd: `# Verificando respostas: o método CONFERE

*Transcrição e notas do vídeo.*

Modelos de linguagem podem errar com total confiança. Por isso, toda resposta que será **usada para decidir, publicar ou enviar** precisa de verificação proporcional ao risco. Neste vídeo apresentamos o método **CONFERE**, um checklist em sete passos.

## Primeiro: classifique o risco

| Risco | Exemplos | Nível de verificação |
|---|---|---|
| Baixo | Ideias de nomes, rascunho de post pessoal | Leitura rápida |
| Médio | E-mail para cliente, resumo de reunião | Conferir fatos e números |
| Alto | Saúde, jurídico, financeiro, dados publicados | Verificação completa em fonte primária + especialista |

## O método CONFERE

### C — Cheque as fontes
A resposta cita fontes? **Abra cada link** e confira se ele existe e diz o que foi afirmado. Referências inventadas são uma forma comum de alucinação.

### O — Observe números e datas
Números, porcentagens, datas e valores são onde os erros mais aparecem. Refaça contas em uma calculadora ou planilha. Desconfie de números "redondos demais" sem fonte.

### N — Nomes e citações
Pessoas, empresas, leis e citações entre aspas devem ser verificados. Uma frase atribuída a alguém pode ter sido inventada.

### F — Fonte primária
Para afirmações importantes, vá à **fonte original**: o texto da lei no site oficial, a documentação do software, o artigo científico, o relatório do órgão público. Notícias e blogs são fontes secundárias.

### E — Examine a consistência
Pergunte de novo de outra forma, ou em uma conversa nova. Se as respostas se contradizem, há incerteza. Também vale perguntar: "Quais partes desta resposta têm maior chance de estar erradas?" — o modelo frequentemente aponta seus pontos fracos.

### R — Recência
O assunto muda com frequência (leis, preços, versões de software, eventos)? Lembre-se da **data de corte** do modelo. Informações recentes precisam ser confirmadas em fontes atualizadas.

### E — Especialista
Em temas de alto risco — saúde, direito, finanças, segurança —, a IA serve para **preparar perguntas**, não para dar a palavra final. Consulte um profissional qualificado.

## Técnicas para facilitar a verificação

1. **Peça citações literais** quando enviar um documento: "cite o trecho exato que sustenta cada afirmação". Assim, você confere com um "Ctrl+F".
2. **Peça o grau de confiança**: "Indique quais afirmações você considera bem estabelecidas e quais são incertas." Não é infalível, mas ajuda a priorizar.
3. **Use ferramentas com busca** quando o tema for atual, e mesmo assim abra os links citados.
4. **Separe fatos de opiniões**: "Divida a resposta em fatos verificáveis e recomendações."

## Exemplo

Você pergunta: "Qual o prazo para devolver um produto comprado pela internet no Brasil?" A IA responde: "7 dias, pelo direito de arrependimento do Código de Defesa do Consumidor."

Aplicando o CONFERE: a resposta cita uma lei (**N**), então vá à **fonte primária** (**F**): o texto do Código de Defesa do Consumidor no site oficial do governo, artigo 49. Confirmado o prazo, você pode usar a informação com segurança.

## Resumo do vídeo

- Verifique de acordo com o risco.
- **CONFERE**: Cheque fontes, Observe números, Nomes e citações, Fonte primária, Examine consistência, Recência, Especialista.
- Facilite a verificação pedindo citações literais e separando fatos de opiniões.`,
            },
          ],
        },
        {
          title: "Segurança e fluxos pessoais",
          lessons: [
            {
              title: "Privacidade e dados sensíveis",
              type: "text",
              videoUrl: null,
              durationMin: 10,
              contentMd: `# Privacidade e dados sensíveis

Tudo que você digita em uma ferramenta de IA na nuvem **sai do seu computador** e é processado nos servidores do provedor. Dependendo do serviço e do plano, as conversas podem ser armazenadas, revisadas por pessoas para fins de segurança ou usadas para treinar modelos futuros. Por isso, a pergunta antes de colar qualquer coisa é: **"Eu publicaria isso em um lugar que não controlo?"**

## O que nunca colar (ou só com autorização e ferramenta aprovada)

| Categoria | Exemplos |
|---|---|
| **Credenciais** | Senhas, tokens de acesso, chaves de API, códigos de verificação |
| **Dados pessoais de terceiros** | CPF, RG, endereço, telefone, e-mail de clientes ou colegas |
| **Dados pessoais sensíveis** | Saúde, origem racial ou étnica, religião, opinião política, orientação sexual, dados biométricos e genéticos |
| **Dados financeiros** | Números de cartão, extratos, dados bancários |
| **Informação confidencial da empresa** | Contratos, estratégias, código-fonte proprietário, resultados não divulgados |
| **Documentos protegidos por sigilo** | Processos em segredo de justiça, prontuários médicos |

## O que diz a LGPD

A **Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018)** regula o tratamento de dados pessoais no Brasil. Conceitos importantes:

- **Dado pessoal**: informação que identifica ou pode identificar uma pessoa (nome, CPF, e-mail, endereço IP, entre outros).
- **Dado pessoal sensível**: categoria com proteção reforçada, como saúde, religião, biometria e opinião política.
- **Tratamento**: qualquer operação com dados — coletar, armazenar, compartilhar, **enviar para um serviço de terceiros**.
- O tratamento precisa de uma **base legal** (como consentimento ou execução de contrato) e de uma **finalidade** definida.

Colar a planilha de clientes em uma ferramenta de IA pessoal, sem autorização da empresa, pode configurar compartilhamento indevido de dados.

## Técnicas de proteção

### 1. Anonimize ou pseudonimize
Substitua dados identificáveis antes de colar:

- "João Silva, CPF 123..." → "Cliente A"
- "Rua das Flores, 45" → "[ENDEREÇO]"
- "Empresa XYZ Ltda." → "Empresa Cliente"

A IA continua conseguindo ajudar com a estrutura e o raciocínio, sem acessar os dados reais.

### 2. Use dados fictícios
Para testar uma fórmula de planilha ou um texto modelo, crie exemplos inventados com o mesmo formato.

### 3. Abstraia o problema
Em vez de colar o contrato, pergunte: "Quais cláusulas costumam proteger um prestador de serviço em caso de atraso no pagamento?"

### 4. Configure a ferramenta
Muitas ferramentas permitem **desativar o uso das conversas para treinamento** e apagar o histórico. Verifique as configurações de privacidade e leia a política de dados do serviço.

### 5. Use as ferramentas aprovadas pela organização
Empresas frequentemente contratam versões corporativas com garantias contratuais de privacidade. No trabalho, use **apenas as ferramentas autorizadas** e siga a política interna de uso de IA.

## Cuidado com o caminho inverso

Privacidade não é só o que você envia. Respostas da IA podem conter **dados de terceiros** ou textos protegidos. Não publique informações sobre pessoas reais geradas pela IA sem verificar e sem necessidade legítima.

## Checklist de 10 segundos

Antes de enviar, pergunte-se:

1. Tem senha, chave ou token? → **Remova.**
2. Tem dado que identifica alguém? → **Anonimize.**
3. É confidencial da empresa? → **Use só ferramenta aprovada, ou não envie.**
4. Eu ficaria confortável se isso vazasse? → Se não, **não envie.**

## Pontos-chave

- O que você cola sai do seu controle.
- Nunca envie credenciais, dados sensíveis ou dados de terceiros sem autorização.
- Anonimize, use dados fictícios ou abstraia o problema.`,
            },
            {
              title: "Montando seu fluxo de trabalho pessoal com IA",
              type: "video",
              videoUrl: null,
              durationMin: 13,
              contentMd: `# Montando seu fluxo de trabalho pessoal com IA

*Transcrição e notas do vídeo.*

Usar IA de vez em quando gera ganhos pontuais. Integrá-la em um **fluxo de trabalho** consistente gera ganhos que se acumulam. Neste vídeo, você monta o seu em quatro etapas.

## Etapa 1: mapeie suas tarefas

Durante uma semana, anote as tarefas que você repete. Depois, classifique cada uma em uma matriz de **frequência × potencial de ajuda da IA**:

| | Alto potencial | Baixo potencial |
|---|---|---|
| **Alta frequência** | Comece aqui (ex.: responder e-mails, atas de reunião) | Automatize de outra forma ou mantenha |
| **Baixa frequência** | Use quando surgir (ex.: planejar um evento) | Ignore |

Tarefas com alto potencial costumam envolver **linguagem**: escrever, resumir, reformular, classificar, extrair informações, gerar ideias.

Tarefas com baixo potencial: as que exigem dados que a IA não tem, decisões com alto risco ou contato humano essencial.

## Etapa 2: crie uma biblioteca de prompts

Para cada tarefa frequente, escreva um **prompt modelo** com espaços para preencher. Guarde em um documento, aplicativo de notas ou nos recursos de "prompts salvos" da sua ferramenta.

Exemplo de modelo:

> **[ATA DE REUNIÃO]**
> A partir da transcrição abaixo, gere uma ata com: contexto (1 frase), decisões, tabela de tarefas (tarefa | responsável | prazo) e pendências. Use "não definido" quando faltar informação. Não invente.
> Transcrição: """{colar aqui}"""

Boas práticas para a biblioteca:

- Dê **nomes padronizados** (ex.: [E-MAIL-RECUSA], [RESUMO-EXECUTIVO]).
- Registre **versão e data** quando melhorar um prompt.
- Anote **quando não usar** (ex.: "não usar com dados de clientes").

## Etapa 3: defina instruções permanentes

A maioria das ferramentas permite configurar **instruções personalizadas** ou criar **assistentes personalizados** com uma mensagem de sistema fixa. Coloque ali o que vale para tudo:

> Sou analista de marketing. Responda em português do Brasil, de forma direta. Prefira tópicos curtos. Quando não tiver certeza de um fato, diga explicitamente. Nunca invente números.

Isso evita repetir as mesmas instruções em toda conversa.

## Etapa 4: encadeie e revise

Tarefas maiores funcionam melhor como **cadeias** de passos simples. Exemplo de fluxo para preparar uma apresentação:

1. **Resumir** o relatório-base (prompt [RESUMO-EXECUTIVO]).
2. **Gerar estrutura** de 8 slides a partir do resumo.
3. **Escrever** o texto de cada slide.
4. **Revisar** com o método CONFERE: números, nomes e fontes.
5. **Ajustar** a voz e os exemplos você mesmo.

A revisão humana fica sempre **no final** e nos pontos críticos.

## Medindo o ganho

Depois de duas semanas, compare: quanto tempo cada tarefa levava antes e quanto leva agora, incluindo o tempo de revisão? Se uma tarefa passou de 30 para 10 minutos, ótimo. Se a revisão consome mais tempo do que fazer sozinho, ajuste o prompt ou devolva a tarefa ao modo manual. **Nem toda tarefa precisa de IA.**

## Revisão mensal do fluxo

Uma vez por mês, reserve 20 minutos para:

- remover prompts que você não usa;
- melhorar os que exigem muitas correções;
- adicionar novas tarefas que surgiram;
- revisar se alguma tarefa envolve dados sensíveis.

## Resumo do vídeo

- Mapeie tarefas por frequência e potencial de ajuda da IA.
- Monte uma biblioteca de prompts modelo, com nomes e versões.
- Configure instruções permanentes.
- Encadeie passos simples e mantenha a revisão humana no final.
- Meça o ganho real, incluindo o tempo de revisão.`,
            },
          ],
        },
      ],
    },
  ],
};

export default track;
