import type { SeedCourse, SeedTrack } from "./types";

const sqlCourse: SeedCourse = {
  slug: "sql-do-zero-ao-dashboard",
  title: "SQL do Zero ao Dashboard",
  summary:
    "Aprenda a consultar, agregar e otimizar dados com SQL até construir as métricas de um dashboard real.",
  descriptionMd: `SQL é a língua franca dos dados: quase toda empresa guarda suas informações em bancos relacionais, e quem sabe consultá-los diretamente não depende de ninguém para responder perguntas de negócio. Neste curso você parte do primeiro \`SELECT\` e chega a consultas analíticas com CTEs e window functions.

Usamos ao longo de todo o curso um banco fictício de uma plataforma de cursos online, com as tabelas \`alunos\`, \`cursos\`, \`aulas\`, \`matriculas\` e \`progresso\`. Cada aula traz consultas prontas para você adaptar.

No módulo final você entende por que consultas ficam lentas, como índices funcionam e como transformar tudo isso em métricas confiáveis — como taxa de conclusão e alunos ativos por semana — prontas para alimentar um dashboard.`,
  level: "intermediate",
  starterQuestions: [
    "Qual a diferença entre WHERE e HAVING?",
    "Por que meu LEFT JOIN virou um INNER JOIN quando coloquei um filtro no WHERE?",
    "Como calculo a taxa de conclusão de um curso sem dividir por zero?",
  ],
  modules: [
    {
      title: "Fundamentos de consulta",
      lessons: [
        {
          title: "Seu primeiro SELECT: tabelas, linhas e colunas",
          type: "video",
          videoUrl: null,
          durationMin: 12,
          contentMd: `# Seu primeiro SELECT: tabelas, linhas e colunas

*Transcrição e notas do vídeo.*

Olá! Nesta aula vamos escrever as primeiras consultas no banco que usaremos durante todo o curso: o banco de uma plataforma de cursos online.

## Tabelas, linhas e colunas

Um banco relacional organiza dados em **tabelas**. Cada **linha** representa um registro (um aluno, uma matrícula) e cada **coluna** representa um atributo (nome, e-mail, data de cadastro). Toda coluna tem um **tipo**: \`integer\`, \`text\`, \`date\`, \`timestamp\`, \`boolean\` e assim por diante.

Nossa tabela \`alunos\` tem as colunas \`id\`, \`nome\`, \`email\`, \`cidade\` e \`criado_em\`. A coluna \`id\` é a **chave primária**: um valor único que identifica cada linha.

## A estrutura básica

\`\`\`sql
SELECT nome, email
FROM alunos
WHERE cidade = 'Curitiba'
ORDER BY nome ASC
LIMIT 10;
\`\`\`

Lendo em voz alta:

- **SELECT** escolhe *quais colunas* aparecem no resultado.
- **FROM** diz *de qual tabela* os dados vêm.
- **WHERE** filtra *quais linhas* entram.
- **ORDER BY** ordena o resultado (\`ASC\` crescente é o padrão; \`DESC\` decrescente).
- **LIMIT** corta o resultado nas primeiras N linhas.

Sem \`ORDER BY\`, o banco **não garante nenhuma ordem**. Se você precisa das "10 primeiras", sempre diga primeiras segundo qual critério.

## Ordem lógica de execução

Um detalhe que confunde muita gente: o banco não executa a consulta na ordem em que você escreve. A ordem lógica é:

1. FROM (e JOINs)
2. WHERE
3. GROUP BY
4. HAVING
5. SELECT
6. ORDER BY
7. LIMIT

Por isso um apelido criado no SELECT, como \`SELECT nome AS aluno\`, **não pode ser usado no WHERE** — quando o WHERE roda, o apelido ainda não existe. Já no ORDER BY ele pode ser usado, porque o ORDER BY roda depois do SELECT.

## Expressões e apelidos

Você pode calcular colunas novas:

\`\`\`sql
SELECT
  nome,
  criado_em,
  CURRENT_DATE - criado_em::date AS dias_desde_cadastro
FROM alunos
ORDER BY dias_desde_cadastro DESC;
\`\`\`

O \`AS\` dá um nome (apelido) à coluna calculada.

## Evite SELECT *

\`SELECT *\` traz todas as colunas. É ótimo para explorar uma tabela pela primeira vez, mas em consultas que vão para produção ou dashboards prefira listar as colunas: o resultado fica menor, mais rápido e não quebra quando alguém adiciona uma coluna nova à tabela.

## Resumo

- SELECT escolhe colunas, FROM a tabela, WHERE filtra linhas, ORDER BY ordena, LIMIT limita.
- Sem ORDER BY não há ordem garantida.
- A ordem lógica de execução explica por que apelidos do SELECT não funcionam no WHERE.

Na próxima aula vamos aprofundar os filtros com WHERE, incluindo o comportamento especial do NULL.`,
        },
        {
          title: "Filtros com WHERE: operadores, NULL e LIKE",
          type: "text",
          videoUrl: null,
          durationMin: 10,
          contentMd: `# Filtros com WHERE: operadores, NULL e LIKE

O \`WHERE\` decide quais linhas entram no resultado. Ele avalia uma condição para cada linha e mantém apenas as linhas em que a condição é **verdadeira**.

## Operadores de comparação

| Operador | Significado |
|---|---|
| \`=\` | igual |
| \`<>\` ou \`!=\` | diferente |
| \`<\`, \`<=\`, \`>\`, \`>=\` | comparações de ordem |
| \`BETWEEN a AND b\` | entre a e b, **inclusive** nas duas pontas |
| \`IN (...)\` | pertence a uma lista |
| \`LIKE\` | casamento de padrão em texto |
| \`IS NULL\` / \`IS NOT NULL\` | testa ausência de valor |

## Combinando condições

Use \`AND\`, \`OR\` e \`NOT\`. O \`AND\` tem precedência maior que o \`OR\`, então **use parênteses** sempre que misturar os dois:

\`\`\`sql
-- Matrículas de 2026 nos cursos 3 ou 7
SELECT *
FROM matriculas
WHERE (curso_id = 3 OR curso_id = 7)
  AND matriculado_em >= '2026-01-01';
\`\`\`

Sem os parênteses, a consulta traria *todas* as matrículas do curso 3 (de qualquer ano) mais as do curso 7 em 2026. A forma mais limpa é \`curso_id IN (3, 7)\`.

## Cuidado com BETWEEN e datas

\`matriculado_em BETWEEN '2026-01-01' AND '2026-01-31'\` em uma coluna \`timestamp\` exclui quase todo o dia 31, porque \`'2026-01-31'\` significa meia-noite do dia 31. O padrão seguro para intervalos de tempo é **meio-aberto**:

\`\`\`sql
WHERE matriculado_em >= '2026-01-01'
  AND matriculado_em <  '2026-02-01'
\`\`\`

## LIKE e padrões

- \`%\` casa com qualquer sequência de caracteres (inclusive vazia).
- \`_\` casa com exatamente um caractere.

\`\`\`sql
SELECT nome, email
FROM alunos
WHERE email LIKE '%@exemplo.com';
\`\`\`

No PostgreSQL, \`ILIKE\` faz a mesma coisa ignorando maiúsculas e minúsculas. Um padrão que começa com \`%\` normalmente não consegue usar um índice comum, o que pode deixar a consulta lenta em tabelas grandes.

## NULL: a ausência de valor

\`NULL\` significa "valor desconhecido ou inexistente". Ele não é zero nem texto vazio. Qualquer comparação com NULL usando \`=\` ou \`<>\` resulta em **desconhecido** (nem verdadeiro, nem falso) — é a chamada **lógica de três valores**. Como o WHERE só mantém linhas verdadeiras, esta consulta **nunca retorna nada**:

\`\`\`sql
SELECT * FROM progresso WHERE concluido_em = NULL;  -- errado!
\`\`\`

O certo é:

\`\`\`sql
SELECT * FROM progresso WHERE concluido_em IS NULL;  -- aulas não concluídas
\`\`\`

Outra armadilha: \`WHERE cidade <> 'Recife'\` **não** traz os alunos com cidade NULL. Se quiser incluí-los, escreva \`WHERE cidade <> 'Recife' OR cidade IS NULL\`, ou use \`cidade IS DISTINCT FROM 'Recife'\`, que trata NULL como um valor comparável.

## COALESCE

\`COALESCE(a, b, c)\` devolve o primeiro argumento não nulo. É útil para exibir um valor padrão:

\`\`\`sql
SELECT nome, COALESCE(cidade, 'Não informada') AS cidade
FROM alunos;
\`\`\`

## Resumo

- Use parênteses ao misturar AND e OR.
- Prefira intervalos meio-abertos (>= início e < fim) para datas.
- Nunca compare com \`= NULL\`; use \`IS NULL\`.
- Comparações com NULL resultam em desconhecido e a linha é descartada pelo WHERE.`,
        },
        {
          title: "JOINs: combinando tabelas",
          type: "text",
          videoUrl: null,
          durationMin: 15,
          contentMd: `# JOINs: combinando tabelas

Bancos relacionais evitam repetir informação: a tabela \`matriculas\` guarda apenas \`aluno_id\` e \`curso_id\`, e não o nome do aluno ou o título do curso. Para juntar essas informações usamos **JOIN**. A coluna \`matriculas.aluno_id\` é uma **chave estrangeira** que aponta para \`alunos.id\`.

## INNER JOIN

O \`INNER JOIN\` (ou só \`JOIN\`) mantém apenas as combinações em que a condição do \`ON\` é verdadeira nos dois lados.

\`\`\`sql
SELECT a.nome, c.titulo, m.matriculado_em
FROM matriculas m
JOIN alunos a ON a.id = m.aluno_id
JOIN cursos c ON c.id = m.curso_id;
\`\`\`

Os apelidos \`m\`, \`a\` e \`c\` deixam a consulta curta e evitam ambiguidade quando duas tabelas têm colunas com o mesmo nome (como \`id\`).

Se um aluno não tem nenhuma matrícula, ele **não aparece** no resultado de um INNER JOIN.

## LEFT JOIN

O \`LEFT JOIN\` mantém **todas as linhas da tabela da esquerda**, mesmo sem correspondência. Quando não há correspondência, as colunas da tabela da direita vêm como NULL.

\`\`\`sql
-- Todos os alunos, com ou sem matrícula
SELECT a.nome, m.curso_id
FROM alunos a
LEFT JOIN matriculas m ON m.aluno_id = a.id;
\`\`\`

Um uso clássico é encontrar registros **sem** correspondência — o chamado *anti-join*:

\`\`\`sql
-- Alunos que nunca se matricularam
SELECT a.nome
FROM alunos a
LEFT JOIN matriculas m ON m.aluno_id = a.id
WHERE m.id IS NULL;
\`\`\`

## A armadilha do filtro no WHERE

Este é o erro mais comum com LEFT JOIN. Suponha que você quer todos os alunos e, quando houver, suas matrículas no curso 5:

\`\`\`sql
-- ERRADO: vira um INNER JOIN
SELECT a.nome, m.matriculado_em
FROM alunos a
LEFT JOIN matriculas m ON m.aluno_id = a.id
WHERE m.curso_id = 5;
\`\`\`

Para alunos sem matrícula no curso 5, \`m.curso_id\` é NULL, a condição \`NULL = 5\` é desconhecida e o WHERE descarta a linha. Resultado: o LEFT JOIN se comporta como INNER JOIN. A correção é mover o filtro da tabela da direita para o **ON**:

\`\`\`sql
-- CERTO
SELECT a.nome, m.matriculado_em
FROM alunos a
LEFT JOIN matriculas m
  ON m.aluno_id = a.id
 AND m.curso_id = 5;
\`\`\`

Regra prática: em um LEFT JOIN, filtros sobre a tabela da **esquerda** vão no WHERE; filtros sobre a tabela da **direita** vão no ON.

## Outros tipos

- **RIGHT JOIN**: espelho do LEFT JOIN. Quase sempre dá para reescrever como LEFT JOIN trocando a ordem das tabelas, o que deixa a leitura mais consistente.
- **FULL OUTER JOIN**: mantém as linhas sem correspondência dos dois lados.
- **CROSS JOIN**: produto cartesiano — toda linha de A combinada com toda linha de B. Útil para gerar grades (por exemplo, todos os cursos × todas as semanas).

## Cuidado com a multiplicação de linhas

Se um aluno tem 3 matrículas, ele aparece 3 vezes após o JOIN com \`matriculas\`. Se você depois juntar com \`progresso\` (várias linhas por matrícula), as linhas se multiplicam de novo. Somar ou contar depois disso pode gerar números inflados. Quando os números parecerem altos demais, verifique a **granularidade**: o que uma linha representa depois de cada JOIN? Uma solução comum é agregar cada tabela antes de juntar (veremos isso com CTEs).

## Resumo

- INNER JOIN: só as linhas com correspondência.
- LEFT JOIN: todas da esquerda, NULL quando não há correspondência.
- Filtros sobre a tabela da direita de um LEFT JOIN vão no ON.
- \`LEFT JOIN ... WHERE direita.id IS NULL\` encontra registros sem correspondência.`,
        },
      ],
    },
    {
      title: "Agregação e análise",
      lessons: [
        {
          title: "GROUP BY, HAVING e funções de agregação",
          type: "video",
          videoUrl: null,
          durationMin: 14,
          contentMd: `# GROUP BY, HAVING e funções de agregação

*Transcrição e notas do vídeo.*

Até agora cada linha do resultado correspondia a uma linha da tabela. Nesta aula vamos **resumir** muitas linhas em uma só: quantas matrículas cada curso tem, qual a média de aulas concluídas, e assim por diante.

## Funções de agregação

| Função | O que faz |
|---|---|
| \`COUNT(*)\` | conta linhas, incluindo as que têm NULL |
| \`COUNT(coluna)\` | conta apenas valores **não nulos** da coluna |
| \`COUNT(DISTINCT coluna)\` | conta valores distintos não nulos |
| \`SUM(coluna)\` | soma |
| \`AVG(coluna)\` | média, **ignorando NULLs** |
| \`MIN\` / \`MAX\` | menor e maior valor |

A diferença entre \`COUNT(*)\` e \`COUNT(coluna)\` é muito usada na prática. Na tabela \`progresso\`, a coluna \`concluido_em\` é NULL enquanto a aula não foi terminada. Então:

\`\`\`sql
SELECT
  COUNT(*)            AS aulas_iniciadas,
  COUNT(concluido_em) AS aulas_concluidas
FROM progresso;
\`\`\`

Uma única consulta dá as duas contagens.

## GROUP BY

\`GROUP BY\` divide as linhas em grupos e aplica a agregação a cada grupo:

\`\`\`sql
SELECT curso_id, COUNT(*) AS matriculas
FROM matriculas
GROUP BY curso_id
ORDER BY matriculas DESC;
\`\`\`

Regra de ouro: toda coluna no SELECT que **não** está dentro de uma função de agregação precisa estar no GROUP BY. Se você seleciona \`curso_id\` e \`titulo\`, agrupe pelos dois (ou por uma chave primária da qual o título dependa).

## WHERE versus HAVING

Os dois filtram, mas em momentos diferentes:

- **WHERE** filtra **linhas antes** do agrupamento. Não pode usar funções de agregação.
- **HAVING** filtra **grupos depois** do agrupamento. É onde você usa \`COUNT\`, \`SUM\` etc. em condições.

\`\`\`sql
-- Cursos com mais de 50 matrículas feitas em 2026
SELECT curso_id, COUNT(*) AS matriculas
FROM matriculas
WHERE matriculado_em >= '2026-01-01'   -- filtra linhas
GROUP BY curso_id
HAVING COUNT(*) > 50;                   -- filtra grupos
\`\`\`

Sempre que um filtro puder ir no WHERE, coloque-o lá: o banco descarta linhas mais cedo e agrupa menos dados.

## Agregação condicional

Para contar coisas diferentes na mesma consulta, use \`CASE\` dentro da agregação, ou o \`FILTER\` do PostgreSQL:

\`\`\`sql
SELECT
  curso_id,
  COUNT(*) AS matriculas,
  COUNT(*) FILTER (WHERE status = 'concluido') AS concluidas,
  SUM(CASE WHEN status = 'cancelado' THEN 1 ELSE 0 END) AS canceladas
FROM matriculas
GROUP BY curso_id;
\`\`\`

## Atenção com AVG e NULL

\`AVG(nota)\` ignora as linhas em que \`nota\` é NULL. Se NULL significa "o aluno não fez a prova" e você quer contar isso como zero, escreva \`AVG(COALESCE(nota, 0))\`. As duas médias respondem perguntas diferentes — decida qual faz sentido antes de colocar no dashboard.

## Divisão inteira

Em PostgreSQL, \`7 / 2\` resulta em \`3\`, porque os dois operandos são inteiros. Para obter \`3.5\`, converta um dos lados: \`7::numeric / 2\` ou \`7 * 1.0 / 2\`. Isso será essencial quando calcularmos taxas.

## Resumo

- COUNT(*) conta linhas; COUNT(coluna) ignora NULLs.
- Colunas fora de agregações precisam estar no GROUP BY.
- WHERE filtra linhas antes de agrupar; HAVING filtra grupos depois.
- FILTER e CASE permitem várias contagens condicionais em uma única consulta.`,
        },
        {
          title: "CTEs: consultas legíveis com WITH",
          type: "text",
          videoUrl: null,
          durationMin: 10,
          contentMd: `# CTEs: consultas legíveis com WITH

Consultas analíticas crescem rápido. Uma **CTE** (*Common Table Expression*, ou expressão de tabela comum) permite dar nome a uma subconsulta e usá-la como se fosse uma tabela temporária, deixando a lógica em etapas legíveis.

## Sintaxe

\`\`\`sql
WITH nome_da_cte AS (
  SELECT ...
)
SELECT ...
FROM nome_da_cte;
\`\`\`

Você pode encadear várias CTEs separadas por vírgula, e cada uma pode usar as anteriores.

## Exemplo: aulas concluídas por aluno em cada curso

Queremos saber, para cada matrícula, quantas aulas o aluno concluiu e qual porcentagem do curso isso representa.

\`\`\`sql
WITH total_aulas AS (
  SELECT m.curso_id, COUNT(*) AS total
  FROM aulas au
  JOIN modulos m ON m.id = au.modulo_id
  GROUP BY m.curso_id
),
concluidas AS (
  SELECT p.matricula_id, COUNT(*) AS feitas
  FROM progresso p
  WHERE p.concluido_em IS NOT NULL
  GROUP BY p.matricula_id
)
SELECT
  mat.id AS matricula_id,
  mat.curso_id,
  COALESCE(c.feitas, 0) AS feitas,
  t.total,
  ROUND(100.0 * COALESCE(c.feitas, 0) / t.total, 1) AS pct
FROM matriculas mat
JOIN total_aulas t ON t.curso_id = mat.curso_id
LEFT JOIN concluidas c ON c.matricula_id = mat.id;
\`\`\`

Repare em três boas práticas:

1. **Cada CTE tem uma granularidade clara**: \`total_aulas\` tem uma linha por curso; \`concluidas\`, uma linha por matrícula. Agregar antes de juntar evita a multiplicação de linhas que vimos na aula de JOINs.
2. **LEFT JOIN + COALESCE**: matrículas sem nenhuma aula concluída aparecem com 0 em vez de sumirem.
3. **100.0** força divisão decimal em vez de inteira.

## CTE versus subconsulta

A mesma lógica poderia ser escrita com subconsultas aninhadas no FROM. O resultado é igual, mas a CTE:

- lê de cima para baixo, como uma receita;
- permite reutilizar o mesmo bloco várias vezes na consulta;
- facilita depurar: você pode rodar só o \`SELECT\` final trocando por \`SELECT * FROM concluidas\` para inspecionar uma etapa.

Sobre desempenho: em versões modernas do PostgreSQL, CTEs simples referenciadas uma única vez são normalmente "embutidas" pelo otimizador, sem custo extra. Se quiser forçar o banco a calcular a CTE uma única vez e guardar o resultado, existe a opção \`WITH nome AS MATERIALIZED (...)\`.

## CTEs recursivas

Com \`WITH RECURSIVE\`, uma CTE pode referenciar a si mesma. É usada para percorrer hierarquias (categorias e subcategorias, organogramas) ou gerar sequências:

\`\`\`sql
WITH RECURSIVE dias AS (
  SELECT DATE '2026-01-01' AS dia
  UNION ALL
  SELECT dia + 1 FROM dias WHERE dia < DATE '2026-01-31'
)
SELECT dia FROM dias;
\`\`\`

No PostgreSQL também existe \`generate_series\`, que faz isso de forma mais direta. Gerar todos os dias de um período é útil para dashboards: com um LEFT JOIN a partir da lista de dias, os dias sem nenhuma atividade aparecem com zero em vez de sumirem do gráfico.

## Resumo

- CTEs dão nome a etapas da consulta e melhoram a legibilidade.
- Agregue em CTEs separadas antes de juntar para manter a granularidade correta.
- WITH RECURSIVE resolve hierarquias e sequências.`,
        },
        {
          title: "Window functions: ROW_NUMBER e totais acumulados",
          type: "text",
          videoUrl: null,
          durationMin: 18,
          contentMd: `# Window functions: ROW_NUMBER e totais acumulados

O GROUP BY colapsa várias linhas em uma. As **window functions** (funções de janela) fazem cálculos sobre um conjunto de linhas relacionadas, mas **mantêm todas as linhas** no resultado. Elas são reconhecidas pela cláusula \`OVER\`.

## Anatomia do OVER

\`\`\`sql
funcao() OVER (
  PARTITION BY coluna_grupo
  ORDER BY coluna_ordem
)
\`\`\`

- **PARTITION BY** divide as linhas em grupos independentes (como um GROUP BY que não colapsa).
- **ORDER BY** define a ordem dentro de cada partição.

## ROW_NUMBER: numerando linhas

\`ROW_NUMBER()\` atribui 1, 2, 3... dentro de cada partição. O uso mais comum é pegar **o primeiro (ou último) registro de cada grupo**:

\`\`\`sql
-- Última aula acessada por cada aluno
WITH ordenado AS (
  SELECT
    aluno_id,
    aula_id,
    acessado_em,
    ROW_NUMBER() OVER (
      PARTITION BY aluno_id
      ORDER BY acessado_em DESC
    ) AS rn
  FROM acessos
)
SELECT aluno_id, aula_id, acessado_em
FROM ordenado
WHERE rn = 1;
\`\`\`

Note que precisamos da CTE: window functions são calculadas depois do WHERE, então não dá para escrever \`WHERE ROW_NUMBER() ... = 1\` diretamente.

## ROW_NUMBER, RANK e DENSE_RANK

As três numeram, mas tratam empates de forma diferente. Para notas 10, 9, 9, 8:

| Nota | ROW_NUMBER | RANK | DENSE_RANK |
|---|---|---|---|
| 10 | 1 | 1 | 1 |
| 9 | 2 | 2 | 2 |
| 9 | 3 | 2 | 2 |
| 8 | 4 | 4 | 3 |

- ROW_NUMBER nunca repete (o desempate é arbitrário se o ORDER BY não for único).
- RANK repete em empates e **pula** posições.
- DENSE_RANK repete e **não pula**.

## Totais acumulados

Uma agregação com \`OVER (ORDER BY ...)\` vira um cálculo **acumulado**:

\`\`\`sql
WITH por_dia AS (
  SELECT matriculado_em::date AS dia, COUNT(*) AS novas
  FROM matriculas
  GROUP BY 1
)
SELECT
  dia,
  novas,
  SUM(novas) OVER (ORDER BY dia) AS acumulado
FROM por_dia
ORDER BY dia;
\`\`\`

Com \`PARTITION BY curso_id\`, o acumulado reinicia para cada curso.

## Médias móveis com frames

O **frame** define exatamente quais linhas entram na janela. Uma média móvel de 7 dias:

\`\`\`sql
AVG(novas) OVER (
  ORDER BY dia
  ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
) AS media_movel_7d
\`\`\`

Médias móveis suavizam o ruído diário e são ótimas em gráficos de linha. Atenção: \`ROWS\` conta linhas, não dias. Se houver dias sem nenhuma linha, a janela cobre mais de 7 dias de calendário — gere a série completa de dias antes (com \`generate_series\`) para evitar isso.

## LAG e LEAD

\`LAG(coluna)\` acessa o valor da linha anterior; \`LEAD(coluna)\`, o da próxima. Perfeito para variações:

\`\`\`sql
SELECT
  semana,
  ativos,
  ativos - LAG(ativos) OVER (ORDER BY semana) AS variacao
FROM ativos_por_semana;
\`\`\`

Também servem para medir tempo entre eventos, como dias entre uma aula e a seguinte de um mesmo aluno.

## Participação no total

Uma window function sem ORDER BY e sem PARTITION BY enxerga todas as linhas:

\`\`\`sql
SELECT curso_id, matriculas,
       ROUND(100.0 * matriculas / SUM(matriculas) OVER (), 1) AS pct_do_total
FROM matriculas_por_curso;
\`\`\`

## Resumo

- Window functions calculam sobre grupos de linhas sem colapsá-las.
- ROW_NUMBER + filtro rn = 1 resolve "o último registro de cada grupo".
- SUM(...) OVER (ORDER BY ...) gera totais acumulados; frames geram médias móveis.
- LAG e LEAD comparam uma linha com a anterior ou a seguinte.`,
        },
      ],
    },
    {
      title: "Performance e dashboard",
      lessons: [
        {
          title: "Índices e por que consultas ficam lentas",
          type: "video",
          videoUrl: null,
          durationMin: 16,
          contentMd: `# Índices e por que consultas ficam lentas

*Transcrição e notas do vídeo.*

Uma consulta que roda em milissegundos com mil linhas pode levar minutos com cem milhões. Nesta aula entendemos o motivo e a principal ferramenta para resolver: os **índices**.

## Leitura sequencial

Sem um índice adequado, para responder \`WHERE email = 'ana@exemplo.com'\` o banco precisa ler **todas as linhas** da tabela e testar uma por uma. Isso se chama **sequential scan** (leitura sequencial). O custo cresce linearmente com o tamanho da tabela.

## O que é um índice

Um índice é uma estrutura auxiliar, mantida pelo banco, que permite encontrar linhas sem ler a tabela inteira — como o índice remissivo no fim de um livro. O tipo padrão na maioria dos bancos relacionais é a **B-tree** (árvore B): uma árvore balanceada e ordenada em que achar um valor exige percorrer poucos níveis, mesmo com milhões de linhas.

\`\`\`sql
CREATE INDEX idx_alunos_email ON alunos (email);
\`\`\`

B-trees ajudam em igualdade (\`=\`), intervalos (\`<\`, \`>\`, \`BETWEEN\`), \`ORDER BY\` na coluna indexada e \`LIKE 'prefixo%'\` (com a configuração de ordenação adequada). Chaves primárias e restrições \`UNIQUE\` já criam índices automaticamente. **Chaves estrangeiras, no PostgreSQL, não** — se você faz muitos JOINs por \`matriculas.aluno_id\`, crie o índice nessa coluna.

## Índices compostos e a regra do prefixo

\`\`\`sql
CREATE INDEX idx_matr_curso_data ON matriculas (curso_id, matriculado_em);
\`\`\`

Esse índice está ordenado primeiro por \`curso_id\` e, dentro de cada curso, por \`matriculado_em\`. Ele ajuda em:

- \`WHERE curso_id = 5\`
- \`WHERE curso_id = 5 AND matriculado_em >= '2026-06-01'\`

Mas ajuda pouco em \`WHERE matriculado_em >= '2026-06-01'\` sozinho, porque a coluna não é o **prefixo à esquerda** do índice. Coloque primeiro as colunas filtradas por igualdade e depois as filtradas por intervalo.

## Por que o índice às vezes é ignorado

1. **Função sobre a coluna**: \`WHERE LOWER(email) = '...'\` ou \`WHERE DATE(criado_em) = '...'\` não usa um índice simples em \`email\` ou \`criado_em\`. Reescreva como intervalo (\`criado_em >= dia AND criado_em < dia + 1\`) ou crie um **índice de expressão**: \`CREATE INDEX ON alunos (LOWER(email));\`.
2. **Baixa seletividade**: se o filtro retorna boa parte da tabela (por exemplo, \`status = 'ativo'\` em 90% das linhas), ler tudo sequencialmente é mais barato, e o otimizador escolhe isso de propósito.
3. **LIKE com curinga no início**: \`'%termo'\` não aproveita a ordenação da B-tree.
4. **Estatísticas desatualizadas**: o otimizador decide com base em estatísticas da tabela; o comando \`ANALYZE\` as atualiza.

## EXPLAIN: veja o plano

\`\`\`sql
EXPLAIN ANALYZE
SELECT * FROM matriculas WHERE aluno_id = 42;
\`\`\`

\`EXPLAIN\` mostra o plano que o banco pretende usar; com \`ANALYZE\`, ele executa a consulta e mostra tempos reais. Procure por \`Seq Scan\` em tabelas grandes e compare as linhas estimadas com as reais — diferenças grandes indicam estatísticas ruins. Cuidado: \`EXPLAIN ANALYZE\` realmente executa a consulta, inclusive um UPDATE ou DELETE.

## Índices têm custo

Todo INSERT, UPDATE e DELETE precisa atualizar também os índices, e cada índice ocupa espaço em disco. Não crie um índice para cada coluna: crie para os filtros e JOINs que você realmente usa com frequência.

## Outras causas de lentidão

- Trazer colunas e linhas demais (\`SELECT *\` sem filtro).
- JOINs que multiplicam linhas antes de agregar.
- Consultas executadas em loop pela aplicação, uma por item (o problema "N+1").

## Resumo

- Sem índice, o banco faz leitura sequencial.
- B-tree é o índice padrão; índices compostos seguem a regra do prefixo à esquerda.
- Funções sobre a coluna e filtros pouco seletivos impedem o uso do índice.
- Use EXPLAIN ANALYZE para confirmar o que o banco está fazendo.`,
        },
        {
          title: "Construindo métricas para um dashboard",
          type: "text",
          videoUrl: null,
          durationMin: 20,
          contentMd: `# Construindo métricas para um dashboard

Um dashboard só é útil se as pessoas confiam nos números. Nesta aula juntamos tudo o que vimos para construir métricas de uma plataforma de cursos com definições explícitas.

## Passo 1: defina a métrica em palavras

Antes do SQL, escreva a definição. "Taxa de conclusão" pode significar coisas diferentes:

- percentual de **matrículas** que chegaram a 100% das aulas;
- percentual de **aulas iniciadas** que foram concluídas;
- percentual de alunos que concluíram **pelo menos um** curso.

Escolha uma, documente o **numerador**, o **denominador** e o **período**. Neste curso usamos: *taxa de conclusão = matrículas com todas as aulas concluídas ÷ total de matrículas do curso*.

## Passo 2: taxa de conclusão por curso

\`\`\`sql
WITH total_aulas AS (
  SELECT mo.curso_id, COUNT(*) AS total
  FROM aulas au
  JOIN modulos mo ON mo.id = au.modulo_id
  GROUP BY mo.curso_id
),
feitas AS (
  SELECT matricula_id, COUNT(*) AS feitas
  FROM progresso
  WHERE concluido_em IS NOT NULL
  GROUP BY matricula_id
),
status_matricula AS (
  SELECT
    m.curso_id,
    COALESCE(f.feitas, 0) >= t.total AS concluiu
  FROM matriculas m
  JOIN total_aulas t ON t.curso_id = m.curso_id
  LEFT JOIN feitas f ON f.matricula_id = m.id
)
SELECT
  curso_id,
  COUNT(*) AS matriculas,
  COUNT(*) FILTER (WHERE concluiu) AS concluidas,
  ROUND(
    100.0 * COUNT(*) FILTER (WHERE concluiu) / NULLIF(COUNT(*), 0),
    1
  ) AS taxa_conclusao_pct
FROM status_matricula
GROUP BY curso_id
ORDER BY taxa_conclusao_pct DESC;
\`\`\`

Detalhes importantes:

- **NULLIF(COUNT(*), 0)** transforma um denominador zero em NULL. Dividir por NULL resulta em NULL, em vez de um erro de divisão por zero.
- **100.0** evita a divisão inteira.
- O **LEFT JOIN** garante que matrículas sem nenhuma aula concluída contem no denominador.

## Passo 3: alunos ativos por semana

"Ativo" também precisa de definição. Aqui: aluno com pelo menos um acesso a uma aula na semana.

\`\`\`sql
SELECT
  DATE_TRUNC('week', acessado_em) AS semana,
  COUNT(DISTINCT aluno_id) AS alunos_ativos
FROM acessos
WHERE acessado_em >= CURRENT_DATE - INTERVAL '12 weeks'
GROUP BY 1
ORDER BY 1;
\`\`\`

\`DATE_TRUNC('week', ...)\` arredonda cada data para o início da semana (segunda-feira, no PostgreSQL). O **COUNT(DISTINCT)** é essencial: um aluno que acessou 30 aulas na semana conta uma vez.

## Passo 4: onde os alunos abandonam

Para achar o "ponto de abandono", conte quantas matrículas concluíram cada aula, na ordem do curso:

\`\`\`sql
SELECT
  au.posicao,
  au.titulo,
  COUNT(p.id) FILTER (WHERE p.concluido_em IS NOT NULL) AS concluiram
FROM aulas au
JOIN modulos mo ON mo.id = au.modulo_id
LEFT JOIN progresso p ON p.aula_id = au.id
WHERE mo.curso_id = 3
GROUP BY au.posicao, au.titulo
ORDER BY au.posicao;
\`\`\`

Uma queda brusca entre duas aulas consecutivas é um sinal para revisar o conteúdo daquela aula. Isso é um **funil**.

## Boas práticas para dashboards

1. **Mostre o denominador** junto com a taxa: 80% de 5 matrículas é muito diferente de 80% de 5.000.
2. **Fixe o período** e deixe-o visível ("últimas 12 semanas").
3. **Cuidado com coortes incompletas**: alunos matriculados ontem ainda não tiveram tempo de concluir. Compare taxas de conclusão entre coortes com a mesma idade (por exemplo, "concluiu em até 30 dias após a matrícula").
4. **Guarde as consultas como views** (\`CREATE VIEW vw_taxa_conclusao AS ...\`) para que o dashboard e as análises usem a mesma definição.
5. **Teste com casos conhecidos**: um curso sem matrículas, um aluno que concluiu tudo, um aluno que não fez nada.

## Resumo

- Defina numerador, denominador e período antes de escrever SQL.
- Use NULLIF para evitar divisão por zero e 100.0 para evitar divisão inteira.
- COUNT(DISTINCT) para usuários ativos; funis por aula revelam pontos de abandono.
- Views mantêm uma única definição oficial de cada métrica.`,
        },
      ],
    },
  ],
};

const pythonCourse: SeedCourse = {
  slug: "python-para-analise-de-dados",
  title: "Python para Análise de Dados",
  summary:
    "Use Python e pandas para carregar, limpar, combinar e visualizar dados em uma análise completa.",
  descriptionMd: `Planilhas resolvem muita coisa, até o dia em que os dados ficam grandes demais, bagunçados demais ou precisam ser processados toda semana do mesmo jeito. Python com a biblioteca **pandas** é a ferramenta mais usada para esse trabalho: análises reprodutíveis, que você roda de novo com um comando.

O curso começa revisando o Python que realmente importa para dados e passa pelos fundamentos do pandas: DataFrames, leitura de CSV, filtros, \`groupby\`, \`merge\` e tratamento de valores ausentes.

No final você faz uma mini análise ponta a ponta, investigando onde os alunos de uma plataforma de cursos abandonam o conteúdo, e aprende a escolher o gráfico certo para comunicar o resultado.`,
  level: "intermediate",
  starterQuestions: [
    "Qual a diferença entre loc e iloc no pandas?",
    "Quando devo usar dropna e quando devo usar fillna?",
    "Que tipo de gráfico devo usar para mostrar uma evolução ao longo do tempo?",
  ],
  modules: [
    {
      title: "Python e pandas essencial",
      lessons: [
        {
          title: "Python para dados: o essencial em 15 minutos",
          type: "video",
          videoUrl: null,
          durationMin: 15,
          contentMd: `# Python para dados: o essencial em 15 minutos

*Transcrição e notas do vídeo.*

Este curso assume que você já viu Python antes. Nesta aula revisamos só o que mais aparece em análise de dados.

## Tipos básicos

- \`int\` e \`float\`: números inteiros e de ponto flutuante. Atenção: \`0.1 + 0.2\` resulta em \`0.30000000000000004\`, por causa da representação binária. Para comparar floats use uma tolerância, como \`math.isclose\`.
- \`str\`: texto. Métodos úteis: \`.strip()\`, \`.lower()\`, \`.split(",")\`, \`.replace()\`.
- \`bool\`: \`True\` e \`False\`.
- \`None\`: ausência de valor.

## Listas e dicionários

\`\`\`python
notas = [7.5, 9.0, 6.0, 8.5]
notas.append(10.0)
print(notas[0], notas[-1])   # primeiro e último
print(notas[1:3])            # fatia: índices 1 e 2

aluno = {"nome": "Ana", "cidade": "Recife", "cursos": 3}
print(aluno["nome"])
print(aluno.get("email", "sem e-mail"))  # valor padrão se a chave não existe
\`\`\`

Listas são ordenadas e acessadas por posição; dicionários mapeiam **chaves** para **valores**. Uma lista de dicionários é exatamente o formato de muitos dados que chegam de APIs em JSON — e o pandas transforma isso em tabela com \`pd.DataFrame(lista)\`.

## Compreensões de lista

\`\`\`python
aprovados = [n for n in notas if n >= 7]
quadrados = {n: n ** 2 for n in range(5)}  # compreensão de dicionário
\`\`\`

Elas substituem laços curtos de forma legível.

## Funções

\`\`\`python
def taxa(parte, total):
    """Retorna parte/total em %, ou None se total for zero."""
    if total == 0:
        return None
    return round(100 * parte / total, 1)

print(taxa(30, 120))  # 25.0
\`\`\`

Em Python 3, \`/\` sempre produz float (\`7 / 2\` é \`3.5\`); \`//\` é a divisão inteira. Docstrings (o texto entre aspas triplas) documentam o que a função faz.

## f-strings

\`\`\`python
nome, pct = "Ana", 87.456
print(f"{nome} concluiu {pct:.1f}% do curso")  # Ana concluiu 87.5% do curso
\`\`\`

O \`:.1f\` formata com uma casa decimal; \`:,\` adiciona separador de milhar.

## Por que não laços em pandas

Em Python puro, percorrer um milhão de linhas com \`for\` é lento. O pandas, construído sobre o **NumPy**, faz operações **vetorizadas**: a operação é aplicada à coluna inteira de uma vez, em código compilado.

\`\`\`python
# Lento e verboso
df["pct"] = [100 * f / t for f, t in zip(df["feitas"], df["total"])]

# Vetorizado: rápido e claro
df["pct"] = 100 * df["feitas"] / df["total"]
\`\`\`

Regra prática: se você está escrevendo um \`for\` sobre as linhas de um DataFrame, provavelmente existe um jeito vetorizado. Evite também \`df.iterrows()\` e \`df.apply\` linha a linha quando houver alternativa.

## Ambiente

Use um **ambiente virtual** (\`python -m venv .venv\`) para isolar as bibliotecas de cada projeto e instale com \`pip install pandas matplotlib\`. Notebooks Jupyter são ótimos para explorar; para análises que rodam com frequência, mova o código para scripts \`.py\`.

## Resumo

- Listas (posição) e dicionários (chave → valor) são a base; lista de dicionários vira DataFrame.
- \`/\` é divisão real, \`//\` é inteira.
- Prefira operações vetorizadas a laços em DataFrames.`,
        },
        {
          title: "DataFrame e Series: a estrutura central do pandas",
          type: "text",
          videoUrl: null,
          durationMin: 12,
          contentMd: `# DataFrame e Series: a estrutura central do pandas

O pandas tem duas estruturas principais:

- **Series**: uma coluna — um vetor de valores com um **índice** (os rótulos das linhas) e um único tipo (\`dtype\`).
- **DataFrame**: uma tabela — um conjunto de Series que compartilham o mesmo índice. Cada coluna pode ter um tipo diferente.

\`\`\`python
import pandas as pd

df = pd.DataFrame({
    "aluno": ["Ana", "Bruno", "Carla"],
    "curso": ["SQL", "Python", "SQL"],
    "aulas_feitas": [8, 3, 5],
})
df["aulas_feitas"]   # uma Series
df[["aluno", "curso"]]  # um DataFrame (repare nos colchetes duplos)
\`\`\`

## Lendo um CSV

\`\`\`python
matriculas = pd.read_csv(
    "matriculas.csv",
    sep=";",                       # separador; o padrão é vírgula
    encoding="utf-8",              # arquivos antigos podem estar em "latin-1"
    decimal=",",                   # números no formato brasileiro (3,5)
    parse_dates=["matriculado_em"],  # converte a coluna para datetime
    dtype={"cep": "string"},       # evita perder zeros à esquerda
)
\`\`\`

Parâmetros que salvam tempo:

- **sep**: CSVs gerados por planilhas em português frequentemente usam ponto e vírgula.
- **encoding**: um erro \`UnicodeDecodeError\` geralmente se resolve com \`encoding="latin-1"\`.
- **decimal** e **thousands**: para números como \`1.234,56\`.
- **parse_dates**: sem ele, datas ficam como texto (\`object\`) e não dá para extrair mês ou fazer contas.
- **dtype**: códigos como CEP, CPF fictício ou IDs com zeros à esquerda devem ser lidos como texto.
- **usecols**: lê apenas as colunas necessárias, economizando memória.

## Primeira inspeção

Sempre que carregar um dataset, rode:

\`\`\`python
matriculas.shape        # (linhas, colunas)
matriculas.head()       # primeiras 5 linhas
matriculas.info()       # colunas, tipos e contagem de não nulos
matriculas.describe()   # estatísticas das colunas numéricas
matriculas["status"].value_counts()  # frequência de cada categoria
\`\`\`

O \`info()\` é especialmente revelador: se uma coluna que deveria ser numérica aparece como \`object\`, há algum valor estranho nela (por exemplo, \`"n/a"\` ou um número com vírgula). Se a contagem de não nulos é menor que o número de linhas, há valores ausentes.

O \`describe()\` mostra contagem, média, desvio padrão, mínimo, quartis (25%, 50% — a mediana — e 75%) e máximo. Compare média e mediana: se forem muito diferentes, a distribuição é assimétrica ou há valores extremos.

## Tipos de dados (dtypes) comuns

| dtype | Uso |
|---|---|
| \`int64\` | inteiros |
| \`float64\` | decimais (e inteiros com NaN) |
| \`object\` / \`string\` | texto |
| \`bool\` | verdadeiro/falso |
| \`datetime64[ns]\` | datas e horas |
| \`category\` | texto com poucos valores repetidos; economiza memória |

Conversões úteis:

\`\`\`python
df["nota"] = pd.to_numeric(df["nota"], errors="coerce")   # inválidos viram NaN
df["data"] = pd.to_datetime(df["data"], dayfirst=True)    # 31/12/2026
\`\`\`

O \`errors="coerce"\` transforma valores que não podem ser convertidos em NaN, em vez de lançar erro — depois você conta quantos viraram NaN para saber o tamanho do problema.

## Criando colunas

\`\`\`python
df["pct"] = 100 * df["aulas_feitas"] / 10
df["mes"] = matriculas["matriculado_em"].dt.month    # acessor .dt para datas
df["curso_lower"] = df["curso"].str.lower()          # acessor .str para texto
\`\`\`

## Resumo

- Series é uma coluna; DataFrame é uma tabela de Series com índice comum.
- Configure sep, encoding, decimal, parse_dates e dtype ao ler CSVs.
- head, info, describe e value_counts são a primeira inspeção obrigatória.`,
        },
      ],
    },
    {
      title: "Manipulação de dados",
      lessons: [
        {
          title: "Filtrando e selecionando: loc, iloc e máscaras booleanas",
          type: "text",
          videoUrl: null,
          durationMin: 12,
          contentMd: `# Filtrando e selecionando: loc, iloc e máscaras booleanas

Selecionar as linhas e colunas certas é metade do trabalho de análise. O pandas oferece várias formas; estas são as essenciais.

## loc versus iloc

- **\`.loc\`** seleciona por **rótulo**: nomes do índice e nomes das colunas.
- **\`.iloc\`** seleciona por **posição inteira**: 0, 1, 2...

\`\`\`python
df.loc[0, "aluno"]              # linha com rótulo 0, coluna "aluno"
df.loc[:, ["aluno", "curso"]]   # todas as linhas, duas colunas
df.iloc[0:3, 0:2]               # 3 primeiras linhas, 2 primeiras colunas
\`\`\`

Uma diferença sutil: em \`.loc\`, fatias **incluem** o final (\`df.loc[0:3]\` traz os rótulos 0, 1, 2 e 3); em \`.iloc\`, como no Python padrão, o final é **excluído** (\`df.iloc[0:3]\` traz as posições 0, 1 e 2).

Depois de um filtro ou ordenação, rótulos e posições deixam de coincidir. Se quiser renumerar o índice, use \`df.reset_index(drop=True)\`.

## Máscaras booleanas

Uma comparação sobre uma coluna produz uma Series de \`True\`/\`False\` — uma **máscara**. Usar a máscara dentro de colchetes mantém só as linhas \`True\`:

\`\`\`python
mascara = df["aulas_feitas"] >= 5
df[mascara]
# ou, direto:
df[df["aulas_feitas"] >= 5]
\`\`\`

### Combinando condições

Use \`&\` (e), \`|\` (ou) e \`~\` (não) — **não** use \`and\`/\`or\` do Python, que geram erro com Series. E coloque **cada condição entre parênteses**, porque \`&\` tem precedência maior que \`>=\`:

\`\`\`python
df[(df["curso"] == "SQL") & (df["aulas_feitas"] >= 5)]
df[(df["curso"] == "SQL") | (df["curso"] == "Python")]
df[~df["curso"].isin(["SQL", "Python"])]
\`\`\`

### Métodos de filtro úteis

\`\`\`python
df[df["curso"].isin(["SQL", "Python"])]            # pertence à lista
df[df["aluno"].str.contains("an", case=False)]      # contém texto
df[df["nota"].between(7, 10)]                       # intervalo inclusivo
df[df["email"].isna()]                              # valores ausentes
\`\`\`

## query: filtros como texto

\`\`\`python
df.query("curso == 'SQL' and aulas_feitas >= 5")
limite = 5
df.query("aulas_feitas >= @limite")   # @ referencia uma variável Python
\`\`\`

O \`query\` aceita \`and\`/\`or\` e costuma ser mais legível para filtros longos.

## Filtrar e alterar: use loc

Para modificar valores de linhas filtradas, faça tudo em um único \`.loc\`:

\`\`\`python
# Correto
df.loc[df["aulas_feitas"] >= 10, "status"] = "concluido"

# Problemático: indexação encadeada
df[df["aulas_feitas"] >= 10]["status"] = "concluido"
\`\`\`

A segunda forma pode alterar uma **cópia temporária** em vez do DataFrame original, e o pandas emite o aviso \`SettingWithCopyWarning\`. Quando quiser trabalhar em um subconjunto separado, crie uma cópia explícita: \`sql = df[df["curso"] == "SQL"].copy()\`.

## Ordenando e selecionando os maiores

\`\`\`python
df.sort_values("aulas_feitas", ascending=False)
df.sort_values(["curso", "aulas_feitas"], ascending=[True, False])
df.nlargest(3, "aulas_feitas")    # 3 maiores valores
\`\`\`

## Resumo

- \`.loc\` usa rótulos (fatias inclusivas); \`.iloc\` usa posições (fatias exclusivas).
- Combine máscaras com &, | e ~, sempre com parênteses em cada condição.
- Para alterar valores filtrados, use \`df.loc[mascara, coluna] = valor\`.`,
        },
        {
          title: "groupby e merge: agregando e combinando tabelas",
          type: "video",
          videoUrl: null,
          durationMin: 18,
          contentMd: `# groupby e merge: agregando e combinando tabelas

*Transcrição e notas do vídeo.*

Se você fez o curso de SQL, vai se sentir em casa: \`groupby\` é o GROUP BY do pandas e \`merge\` é o JOIN.

## Split-apply-combine

O \`groupby\` segue o padrão **split-apply-combine** (dividir-aplicar-combinar):

1. **Dividir** as linhas em grupos pelos valores de uma ou mais colunas;
2. **Aplicar** uma função a cada grupo (soma, média, contagem);
3. **Combinar** os resultados em uma nova tabela.

\`\`\`python
progresso.groupby("curso")["aulas_feitas"].mean()
\`\`\`

Isso retorna uma Series com a média de aulas feitas por curso, tendo \`curso\` como índice.

## Várias agregações com nomes

A **agregação nomeada** deixa o resultado limpo:

\`\`\`python
resumo = (
    progresso
    .groupby("curso", as_index=False)
    .agg(
        alunos=("aluno_id", "nunique"),
        media_aulas=("aulas_feitas", "mean"),
        max_aulas=("aulas_feitas", "max"),
        matriculas=("aluno_id", "size"),
    )
)
\`\`\`

Cada argumento é \`nome_da_nova_coluna=(coluna_origem, função)\`. O \`as_index=False\` mantém \`curso\` como coluna normal em vez de índice.

Diferenças importantes:

- **\`size\`** conta linhas, incluindo NaN (como \`COUNT(*)\`).
- **\`count\`** conta valores não nulos (como \`COUNT(coluna)\`).
- **\`nunique\`** conta valores distintos (como \`COUNT(DISTINCT)\`).

## transform: o resultado volta para cada linha

\`transform\` calcula por grupo, mas devolve uma Series do tamanho original — o equivalente a uma window function em SQL:

\`\`\`python
progresso["media_do_curso"] = (
    progresso.groupby("curso")["aulas_feitas"].transform("mean")
)
progresso["acima_da_media"] = progresso["aulas_feitas"] > progresso["media_do_curso"]
\`\`\`

## merge: juntando tabelas

\`\`\`python
completo = matriculas.merge(
    alunos,
    left_on="aluno_id",
    right_on="id",
    how="left",
    validate="many_to_one",
    indicator=True,
)
\`\`\`

O parâmetro \`how\` define o tipo de junção:

| how | Equivalente SQL |
|---|---|
| \`"inner"\` (padrão) | INNER JOIN |
| \`"left"\` | LEFT JOIN |
| \`"right"\` | RIGHT JOIN |
| \`"outer"\` | FULL OUTER JOIN |

Quando a coluna tem o mesmo nome nas duas tabelas, use simplesmente \`on="aluno_id"\`.

### Dois parâmetros que evitam bugs

- **\`validate\`**: verifica a cardinalidade esperada. Com \`"many_to_one"\`, o pandas lança erro se a tabela da direita tiver chaves duplicadas — que multiplicariam as linhas silenciosamente. Outras opções: \`"one_to_one"\` e \`"one_to_many"\`.
- **\`indicator=True\`**: cria a coluna \`_merge\` com os valores \`"both"\`, \`"left_only"\` ou \`"right_only"\`. Ótimo para descobrir registros sem correspondência:

\`\`\`python
sem_cadastro = completo[completo["_merge"] == "left_only"]
\`\`\`

Um hábito saudável: compare o número de linhas antes e depois do merge. Em um left join many-to-one, ele deve ser **igual**.

## Tabelas dinâmicas

\`pivot_table\` cria tabelas cruzadas, como uma tabela dinâmica de planilha:

\`\`\`python
pd.pivot_table(
    progresso, index="curso", columns="mes",
    values="aluno_id", aggfunc="nunique", fill_value=0,
)
\`\`\`

## Resumo

- groupby segue split-apply-combine; use agregação nomeada com \`.agg\`.
- size conta linhas, count ignora NaN, nunique conta distintos.
- transform devolve o resultado do grupo para cada linha.
- Em merges, use \`validate\` e \`indicator\` e confira a contagem de linhas.`,
        },
        {
          title: "Valores ausentes: detectar, decidir e tratar",
          type: "text",
          videoUrl: null,
          durationMin: 12,
          contentMd: `# Valores ausentes: detectar, decidir e tratar

Dados reais têm buracos: um campo opcional não preenchido, uma integração que falhou, uma aula que ainda não foi concluída. Tratar valores ausentes é uma **decisão de análise**, não só um passo técnico.

## Como o pandas representa ausência

- **NaN** (*Not a Number*): o marcador padrão em colunas numéricas. Uma coluna de inteiros com um único NaN passa a ser \`float64\`.
- **None**: em colunas de texto (\`object\`), costuma ser tratado também como ausente.
- **NaT** (*Not a Time*): ausência em colunas de data.
- **pd.NA**: marcador usado pelos tipos "anuláveis", como \`Int64\` (com I maiúsculo) e \`string\`, que permitem inteiros com ausentes sem virar float.

Um detalhe importante: **NaN não é igual a nada, nem a si mesmo**. \`np.nan == np.nan\` é \`False\`. Por isso, nunca filtre com \`df["x"] == np.nan\`; use \`isna()\`.

## Detectando

\`\`\`python
df.isna().sum()                  # quantidade de ausentes por coluna
df.isna().mean().round(3) * 100  # percentual de ausentes por coluna
df[df["nota"].isna()]            # linhas com nota ausente
\`\`\`

Cuidado com ausências **disfarçadas**: strings como \`""\`, \`"-"\`, \`"n/a"\`, \`"null"\` ou valores sentinela como \`-1\` e \`999\`. Converta-os para ausentes explicitamente:

\`\`\`python
df = pd.read_csv("dados.csv", na_values=["-", "n/a", "null"])
df["idade"] = df["idade"].replace(-1, np.nan)
\`\`\`

## Por que está faltando?

Antes de tratar, pergunte **por que** o valor está ausente:

- **Ausente por significado**: \`concluido_em\` vazio significa "não concluiu". Não é um erro — é informação. Não preencha com uma data inventada.
- **Ausente aleatoriamente**: uma falha de coleta sem relação com o valor. Remover ou preencher distorce pouco.
- **Ausente por um motivo relacionado ao próprio valor**: por exemplo, alunos insatisfeitos deixam de responder a pesquisa de satisfação. Remover essas linhas **enviesa** a média para cima.

## Estratégias

### Remover: dropna

\`\`\`python
df.dropna()                          # remove linhas com qualquer ausente
df.dropna(subset=["nota"])           # só considera a coluna nota
df.dropna(axis=1, thresh=len(df)*0.5)  # remove colunas com menos de 50% preenchido
\`\`\`

Use quando os ausentes são poucos e aleatórios. Sempre registre quantas linhas foram removidas.

### Preencher: fillna

\`\`\`python
df["cidade"] = df["cidade"].fillna("Não informada")
df["aulas_feitas"] = df["aulas_feitas"].fillna(0)       # quando ausente = zero
df["nota"] = df["nota"].fillna(df["nota"].median())      # imputação pela mediana
df["nota"] = df["nota"].fillna(
    df.groupby("curso")["nota"].transform("median")      # mediana do próprio curso
)
\`\`\`

- Prefira a **mediana** à média quando há valores extremos.
- Imputar pela média/mediana **reduz a variabilidade** artificialmente — muitos valores iguais no centro.
- Para séries temporais, \`ffill()\` repete o último valor conhecido, útil para dados como "preço vigente".

### Marcar

Muitas vezes a melhor opção é preservar a informação de que o valor faltava:

\`\`\`python
df["nota_ausente"] = df["nota"].isna()
\`\`\`

Assim você pode verificar depois se as linhas com ausentes se comportam de forma diferente.

## Agregações ignoram NaN

\`mean()\`, \`sum()\` e \`count()\` ignoram NaN por padrão. A média de \`[10, NaN, 6]\` é 8, não 5,33. Isso é conveniente, mas pode esconder o problema: reporte sempre **sobre quantos valores** a média foi calculada.

## Resumo

- Detecte com \`isna().sum()\` e converta ausências disfarçadas.
- Entenda o motivo da ausência antes de tratar.
- dropna para poucos ausentes aleatórios; fillna com critério explícito; marque com uma coluna booleana quando a ausência for informativa.`,
        },
      ],
    },
    {
      title: "Visualização e análise ponta a ponta",
      lessons: [
        {
          title: "Visualização: escolhendo o gráfico certo",
          type: "text",
          videoUrl: null,
          durationMin: 10,
          contentMd: `# Visualização: escolhendo o gráfico certo

Um bom gráfico responde a **uma pergunta** de forma imediata. O tipo de gráfico deve ser escolhido pela pergunta, não pela estética.

## Qual pergunta, qual gráfico

| Pergunta | Gráfico |
|---|---|
| Como algo evolui ao longo do tempo? | **Linha** |
| Como categorias se comparam? | **Barras** (horizontais se os rótulos forem longos) |
| Como os valores se distribuem? | **Histograma** ou **boxplot** |
| Duas variáveis numéricas se relacionam? | **Dispersão** (scatter) |
| Onde as pessoas desistem de uma sequência de etapas? | **Funil** (barras ordenadas por etapa) |
| Qual a composição de um todo com 2 ou 3 partes? | Barra empilhada (ou, com cautela, pizza) |

### Linha

Para tempo no eixo X. Pontos conectados sugerem continuidade, por isso **não use linha para categorias** sem ordem natural (como nomes de cursos).

### Barras

O comprimento da barra codifica o valor, então **o eixo Y precisa começar em zero**. Um eixo que começa em 80 faz uma diferença de 82 para 84 parecer enorme. Ordene as barras pelo valor (do maior para o menor) a não ser que a categoria tenha ordem própria (meses, etapas).

### Histograma

Divide uma variável numérica em faixas (**bins**) e conta quantas observações caem em cada uma. O número de bins muda a forma percebida: poucos bins escondem detalhes; muitos geram ruído. Experimente alguns valores.

### Boxplot

Mostra mediana, quartis (a caixa vai do 25º ao 75º percentil) e valores atípicos. Ótimo para comparar distribuições entre vários grupos lado a lado.

### Dispersão

Cada ponto é uma observação. Revela correlações, agrupamentos e valores atípicos. Lembre-se: **correlação não é causalidade** — alunos que assistem mais vídeos terminam mais cursos, mas isso não prova que os vídeos causam a conclusão.

## O que evitar

- **Pizza com muitas fatias**: humanos comparam ângulos mal. Acima de 3 fatias, prefira barras.
- **3D**: distorce proporções sem acrescentar informação.
- **Dois eixos Y** com escalas diferentes: facilita conclusões enganosas.
- **Cores demais**: use cor para destacar o que importa (uma série em destaque, as demais em cinza).

## Plotando com pandas e matplotlib

O pandas tem um método \`.plot\` construído sobre o **matplotlib**:

\`\`\`python
import matplotlib.pyplot as plt

ativos.plot(x="semana", y="alunos_ativos", kind="line", title="Alunos ativos por semana")
plt.ylim(bottom=0)
plt.tight_layout()
plt.savefig("ativos.png", dpi=150)
\`\`\`

\`\`\`python
(resumo.sort_values("taxa_conclusao")
       .plot(x="curso", y="taxa_conclusao", kind="barh", legend=False))
plt.xlabel("Taxa de conclusão (%)")
\`\`\`

\`\`\`python
df["nota"].plot(kind="hist", bins=20)
df.plot(x="horas_assistidas", y="nota", kind="scatter", alpha=0.5)
\`\`\`

O \`alpha\` (transparência) ajuda quando muitos pontos se sobrepõem. Bibliotecas como seaborn e plotly oferecem estilos prontos e gráficos interativos, mas os princípios são os mesmos.

## Checklist antes de publicar

1. O título diz a conclusão? ("Conclusão cai após o módulo 2" é melhor que "Conclusão por aula".)
2. Os eixos têm rótulo e unidade?
3. Barras começam em zero?
4. O período e a fonte dos dados estão indicados?
5. Alguém entende o gráfico em 5 segundos sem explicação?

## Resumo

- Linha para tempo, barras para categorias, histograma/boxplot para distribuições, dispersão para relações.
- Barras começam em zero; evite pizza com muitas fatias e gráficos 3D.
- Um título que afirma a conclusão torna o gráfico autoexplicativo.`,
        },
        {
          title: "Mini análise ponta a ponta: onde os alunos abandonam?",
          type: "video",
          videoUrl: null,
          durationMin: 22,
          contentMd: `# Mini análise ponta a ponta: onde os alunos abandonam?

*Transcrição e notas do vídeo.*

Vamos juntar tudo em uma análise completa, do CSV à conclusão. Os dados são fictícios, de uma plataforma de cursos online.

## 1. A pergunta

Comece sempre com uma pergunta específica e acionável: **"Em quais aulas os alunos do curso de SQL mais abandonam, e isso é diferente para quem se matriculou nos últimos 30 dias?"** Uma pergunta vaga como "o que os dados dizem?" leva a análises sem fim.

## 2. Carregar e inspecionar

\`\`\`python
import pandas as pd

aulas = pd.read_csv("aulas.csv")             # aula_id, curso, posicao, titulo
matriculas = pd.read_csv("matriculas.csv", parse_dates=["matriculado_em"])
progresso = pd.read_csv("progresso.csv", parse_dates=["concluido_em"])

for nome, d in {"aulas": aulas, "matriculas": matriculas, "progresso": progresso}.items():
    print(nome, d.shape)
    print(d.isna().sum(), "\\n")
\`\`\`

Na inspeção encontramos: \`concluido_em\` tem muitos NaN (esperado: aulas iniciadas e não concluídas) e há 12 linhas duplicadas em \`progresso\`.

## 3. Limpar

\`\`\`python
antes = len(progresso)
progresso = progresso.drop_duplicates(subset=["matricula_id", "aula_id"])
print(f"Removidas {antes - len(progresso)} duplicatas")

progresso["concluiu"] = progresso["concluido_em"].notna()
\`\`\`

Note que **não preenchemos** \`concluido_em\`: a ausência significa "não concluiu" e virou a coluna booleana \`concluiu\`. Registrar quantas linhas foram removidas torna a análise auditável.

## 4. Combinar

\`\`\`python
sql = matriculas[matriculas["curso"] == "SQL"]
base = (
    sql.merge(progresso, on="matricula_id", how="left", validate="one_to_many")
       .merge(aulas, on="aula_id", how="left", validate="many_to_one")
)
\`\`\`

## 5. Calcular o funil

Para cada aula, quantas matrículas a concluíram, como percentual do total de matrículas do curso:

\`\`\`python
total = sql["matricula_id"].nunique()
funil = (
    base[base["concluiu"] == True]
    .groupby(["posicao", "titulo"], as_index=False)
    .agg(concluiram=("matricula_id", "nunique"))
    .sort_values("posicao")
)
funil["pct"] = 100 * funil["concluiram"] / total
funil["queda_pp"] = funil["pct"].diff()   # variação em pontos percentuais
\`\`\`

O \`diff()\` calcula a diferença para a linha anterior — o equivalente ao \`LAG\` do SQL. A aula com o \`queda_pp\` mais negativo é o maior ponto de abandono.

## 6. Comparar coortes

\`\`\`python
corte = matriculas["matriculado_em"].max() - pd.Timedelta(days=30)
base["coorte"] = base["matriculado_em"].ge(corte).map({True: "recentes", False: "antigos"})
\`\`\`

Cuidado: alunos recentes tiveram **menos tempo** para avançar. Comparar o percentual bruto seria injusto. Uma comparação mais honesta é "concluiu a aula X **em até 14 dias** após a matrícula" para as duas coortes.

## 7. Visualizar

\`\`\`python
ax = funil.plot(x="posicao", y="pct", kind="bar", legend=False)
ax.set_ylim(0, 100)
ax.set_xlabel("Aula (posição no curso)")
ax.set_ylabel("% das matrículas que concluíram")
ax.set_title("Maior queda acontece na aula de JOINs")
\`\`\`

Barras porque as aulas são etapas discretas; eixo de 0 a 100; título com a conclusão.

## 8. Concluir com ressalvas

Neste conjunto fictício, a maior queda (cerca de 18 pontos percentuais) aconteceu entre a aula 2 e a aula 3, a primeira com JOINs. Uma boa conclusão inclui:

- **O achado**: onde e quanto cai.
- **As limitações**: dados de um único período; não sabemos o motivo do abandono.
- **A próxima ação**: por exemplo, testar uma versão da aula 3 dividida em duas partes e medir de novo.

## Resumo do fluxo

Pergunta → carregar → inspecionar → limpar (registrando o que mudou) → combinar (com validate) → calcular → visualizar → concluir com ressalvas e próxima ação.`,
        },
      ],
    },
  ],
};

const ragCourse: SeedCourse = {
  slug: "busca-semantica-e-rag",
  title: "Busca Semântica e RAG",
  summary:
    "Entenda embeddings, busca vetorial e RAG para construir assistentes que respondem com base em documentos — e saiba quando não usar RAG.",
  descriptionMd: `Modelos de linguagem sabem muito, mas não conhecem os documentos da sua empresa, e às vezes inventam respostas com toda a confiança. **RAG** (*Retrieval-Augmented Generation*, geração aumentada por recuperação) resolve isso buscando os trechos relevantes e entregando-os ao modelo junto com a pergunta.

Neste curso você constrói a intuição por trás de **embeddings** e **similaridade de cosseno**, aprende a dividir documentos em chunks, entende como bancos vetoriais como o **pgvector** funcionam e monta um pipeline RAG completo, com citações verificáveis.

Por fim, aprende a medir a qualidade da recuperação com métricas como **recall@k** e, tão importante quanto, a reconhecer quando RAG é a ferramenta errada — por exemplo, quando todo o conteúdo cabe na janela de contexto do modelo.`,
  level: "intermediate",
  starterQuestions: [
    "O que é similaridade de cosseno e por que ela é usada com embeddings?",
    "Qual tamanho de chunk devo usar e para que serve a sobreposição?",
    "Quando não vale a pena usar RAG?",
  ],
  modules: [
    {
      title: "Embeddings e similaridade",
      lessons: [
        {
          title: "Embeddings: transformando texto em vetores",
          type: "video",
          videoUrl: null,
          durationMin: 13,
          contentMd: `# Embeddings: transformando texto em vetores

*Transcrição e notas do vídeo.*

Nesta aula vamos entender a peça central da busca semântica: o **embedding**.

## O problema da busca por palavras-chave

Imagine uma base de ajuda com o artigo "Como redefinir sua senha". Um usuário pesquisa: **"esqueci meu acesso, não consigo entrar"**. Uma busca por palavras-chave procura termos em comum — e não há nenhum. O artigo certo não aparece.

A busca léxica (por palavras) é ótima para termos exatos, como códigos de produto, nomes próprios e siglas. Mas ela não entende **significado**: sinônimos, paráfrases e perguntas formuladas de outro jeito escapam.

## O que é um embedding

Um **embedding** é uma lista de números — um **vetor** — que representa o significado de um texto. Um **modelo de embedding** (uma rede neural treinada para isso) recebe um texto e devolve um vetor com um número fixo de dimensões, tipicamente de algumas centenas a alguns milhares (valores como 384, 768, 1024 ou 1536 são comuns).

A propriedade fundamental: **textos com significado parecido geram vetores próximos** no espaço. "Esqueci minha senha" e "como recupero o acesso à conta" ficam perto; "receita de bolo de cenoura" fica longe dos dois.

## Uma intuição geométrica

Pense em um mapa com só duas dimensões. Cada frase vira um ponto. Frases sobre finanças se agrupam em uma região, frases sobre esportes em outra. Embeddings reais fazem o mesmo, só que em centenas de dimensões, capturando muitos aspectos do significado ao mesmo tempo — tema, intenção, tom. As dimensões individuais normalmente **não têm significado interpretável**; o que importa são as distâncias entre os vetores.

## Busca semântica em três passos

1. **Indexação**: gere o embedding de cada documento (ou de cada pedaço de documento) e guarde.
2. **Consulta**: gere o embedding da pergunta do usuário **com o mesmo modelo**.
3. **Comparação**: encontre os vetores de documentos mais próximos do vetor da pergunta.

## Regras práticas importantes

- **Use o mesmo modelo para documentos e consultas.** Vetores de modelos diferentes vivem em espaços diferentes e não são comparáveis. Se trocar de modelo, é preciso gerar de novo os embeddings de todos os documentos.
- **Alguns modelos diferenciam o tipo de entrada**, pedindo que você indique se o texto é uma consulta ou um documento. Siga a documentação do modelo escolhido.
- **Embeddings têm limite de tamanho de entrada.** Textos longos demais são truncados ou rejeitados, e mesmo quando cabem, um único vetor para um documento enorme "dilui" os assuntos. Por isso dividimos documentos em pedaços (chunks), tema de uma próxima aula.
- **Considere o idioma.** Para conteúdo em português, prefira modelos multilíngues que tenham bom desempenho no idioma.

## Semântica não substitui tudo

Busca semântica pode falhar justamente onde a léxica brilha: um código como "ERRO-4012" ou um nome raro podem não ter um embedding distintivo. Por isso muitos sistemas usam **busca híbrida**: combinam busca por palavras-chave (por exemplo, BM25) com busca vetorial e mesclam os resultados.

## Resumo

- Embedding é um vetor que representa o significado de um texto.
- Textos com significado parecido geram vetores próximos.
- Documentos e consultas devem usar o mesmo modelo de embedding.
- Busca híbrida combina o melhor da busca léxica e da semântica.`,
        },
        {
          title: "Similaridade de cosseno na prática",
          type: "text",
          videoUrl: null,
          durationMin: 12,
          contentMd: `# Similaridade de cosseno na prática

Se embeddings são vetores, precisamos de uma forma de medir **quão próximos** dois vetores estão. A medida mais usada é a **similaridade de cosseno**.

## A ideia

A similaridade de cosseno mede o **ângulo** entre dois vetores, ignorando seus comprimentos:

- vetores apontando na **mesma direção**: ângulo 0°, cosseno **1**;
- vetores **perpendiculares**: ângulo 90°, cosseno **0**;
- vetores em **direções opostas**: ângulo 180°, cosseno **-1**.

Na prática, com embeddings de texto, os valores costumam ficar em uma faixa positiva e estreita, e o que importa é a **ordem**: o documento mais similar é o de maior cosseno.

## A fórmula

Para vetores A e B:

**cos(A, B) = (A · B) / (‖A‖ × ‖B‖)**

- **A · B** é o **produto escalar**: a soma dos produtos elemento a elemento.
- **‖A‖** é a **norma** (comprimento) do vetor: a raiz quadrada da soma dos quadrados dos elementos.

### Exemplo à mão

A = [1, 2, 2] e B = [2, 1, 2]

- A · B = 1×2 + 2×1 + 2×2 = 8
- ‖A‖ = √(1 + 4 + 4) = 3
- ‖B‖ = √(4 + 1 + 4) = 3
- cos = 8 / 9 ≈ **0,889**

## Em Python

\`\`\`python
import numpy as np

def cosseno(a, b):
    a, b = np.asarray(a), np.asarray(b)
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))

print(cosseno([1, 2, 2], [2, 1, 2]))  # 0.888...
\`\`\`

Para comparar uma consulta com muitos documentos de uma vez:

\`\`\`python
docs = np.array(lista_de_embeddings)          # matriz (n_docs, dimensões)
docs = docs / np.linalg.norm(docs, axis=1, keepdims=True)
q = consulta / np.linalg.norm(consulta)
scores = docs @ q                              # um score por documento
top_k = np.argsort(-scores)[:5]                # índices dos 5 mais similares
\`\`\`

## Normalização: cosseno vira produto escalar

Se todos os vetores forem **normalizados** para comprimento 1, o denominador da fórmula vale 1 e **a similaridade de cosseno é igual ao produto escalar**. Por isso é comum normalizar os embeddings ao salvá-los: o cálculo fica mais barato. Muitos modelos de embedding já devolvem vetores normalizados — confira a documentação.

## Similaridade versus distância

Bancos vetoriais frequentemente trabalham com **distâncias** (quanto menor, mais próximo) em vez de similaridades:

- **Distância de cosseno** = 1 − similaridade de cosseno (vai de 0 a 2).
- **Distância euclidiana (L2)**: o comprimento da linha reta entre os pontos.
- **Produto interno**: equivalente ao cosseno quando os vetores são normalizados.

Para vetores normalizados, as três produzem **a mesma ordenação** de resultados. No **pgvector**, extensão de vetores do PostgreSQL, os operadores são:

| Operador | Medida |
|---|---|
| \`<->\` | distância euclidiana (L2) |
| \`<=>\` | distância de cosseno |
| \`<#>\` | produto interno **negativo** (negativo para que "menor = mais próximo") |

\`\`\`sql
SELECT id, conteudo, 1 - (embedding <=> :consulta) AS similaridade
FROM chunks
ORDER BY embedding <=> :consulta
LIMIT 5;
\`\`\`

## Cuidado com limiares fixos

É tentador dizer "acima de 0,8 é relevante". Mas a escala dos scores **varia entre modelos**: um modelo pode dar 0,75 para textos muito parecidos, outro 0,9. Se precisar de um limiar (por exemplo, para responder "não encontrei nada relevante"), calibre-o com exemplos reais do seu próprio conjunto de dados e modelo.

## Resumo

- Similaridade de cosseno mede o ângulo entre vetores: 1 é mesma direção, 0 perpendicular, -1 oposta.
- Com vetores normalizados, cosseno = produto escalar, e cosseno, L2 e produto interno ordenam igual.
- No pgvector, \`<=>\` é distância de cosseno, \`<->\` é L2 e \`<#>\` é produto interno negativo.
- Limiares de similaridade dependem do modelo e precisam ser calibrados.`,
        },
        {
          title: "Chunking: como dividir documentos",
          type: "text",
          videoUrl: null,
          durationMin: 14,
          contentMd: `# Chunking: como dividir documentos

**Chunking** é dividir documentos em pedaços menores (**chunks**) antes de gerar embeddings. É uma das decisões que mais afetam a qualidade de um sistema RAG — muitas vezes mais do que a escolha do modelo.

## Por que dividir

1. **Limite de entrada**: modelos de embedding aceitam um número máximo de tokens.
2. **Precisão**: um vetor para um documento de 40 páginas é uma "média" de muitos assuntos e não fica próximo de nenhuma pergunta específica. Um chunk sobre um único tema é muito mais fácil de encontrar.
3. **Contexto enxuto**: o modelo gerador recebe só os trechos relevantes, gastando menos tokens e com menos distração.

## O dilema do tamanho

- **Chunks pequenos** (uma ou duas frases): embeddings precisos, mas perdem contexto. O chunk "Ele custa o dobro" não diz o que é "ele".
- **Chunks grandes** (várias páginas): contexto rico, mas o embedding fica diluído e você envia texto irrelevante ao modelo.

Um ponto de partida comum é algo entre **200 e 800 tokens** por chunk, ajustado com base na avaliação (veremos recall@k mais adiante). Não existe tamanho universal: perguntas factuais curtas favorecem chunks menores; perguntas que exigem explicação favorecem chunks maiores.

## Estratégias

### 1. Tamanho fixo com sobreposição

Corta o texto a cada N tokens (ou caracteres), com uma **sobreposição** (*overlap*) entre chunks consecutivos — por exemplo, chunks de 500 tokens com 50 a 100 tokens de sobreposição.

\`\`\`python
def chunk_fixo(tokens, tamanho=500, sobreposicao=75):
    passo = tamanho - sobreposicao
    return [tokens[i:i + tamanho] for i in range(0, len(tokens), passo)]
\`\`\`

A sobreposição evita que uma ideia cortada no meio fique incompleta nos dois chunks. É simples e previsível, mas ignora a estrutura do texto.

### 2. Divisão recursiva por separadores

Tenta dividir primeiro pelos separadores "maiores" (parágrafos, \`\\n\\n\`), depois por linhas, depois por frases, e só corta no meio de uma frase em último caso. Respeita melhor as fronteiras naturais e é um bom padrão para texto corrido.

### 3. Por estrutura do documento

Usa a estrutura existente: títulos de Markdown, seções de HTML, artigos de um contrato, perguntas de um FAQ, funções em código-fonte. Cada seção vira um chunk (seções muito longas são subdivididas). Quando o documento tem boa estrutura, essa costuma ser a melhor estratégia.

### 4. Chunking semântico

Gera embeddings frase a frase e corta onde a similaridade entre frases vizinhas cai bruscamente, indicando mudança de assunto. Produz chunks coesos, mas é mais caro e mais difícil de depurar.

## Enriqueça os chunks com metadados

Guarde junto a cada chunk:

- **origem**: id do documento, título, URL, número da página ou seção;
- **posição**: ordem do chunk no documento (permite buscar os vizinhos);
- **atributos para filtro**: data, autor, categoria, permissões de acesso.

Uma técnica simples e eficaz é **prefixar o chunk com o título do documento e da seção** antes de gerar o embedding: "Política de reembolso > Prazos: O reembolso pode ser solicitado em até 7 dias...". O chunk passa a carregar o contexto que perderia isolado.

Metadados também são essenciais para **citações**: sem saber de onde o chunk veio, não é possível mostrar a fonte ao usuário.

## Outras técnicas

- **Small-to-big** (do pequeno para o grande): busca com chunks pequenos e precisos, mas envia ao modelo o trecho maior (a seção ou os chunks vizinhos) que contém o resultado.
- **Limpeza prévia**: remova cabeçalhos e rodapés repetidos, menus de navegação e textos de cookies. Ruído repetido gera chunks inúteis que poluem os resultados.

## Resumo

- Chunking melhora precisão e respeita o limite dos modelos de embedding.
- Tamanho é um dilema entre precisão e contexto; comece por 200–800 tokens e avalie.
- Estratégias: tamanho fixo com sobreposição, recursiva por separadores, por estrutura, semântica.
- Metadados e prefixos de título tornam os chunks encontráveis e citáveis.`,
        },
      ],
    },
    {
      title: "O pipeline RAG",
      lessons: [
        {
          title: "Bancos vetoriais e pgvector",
          type: "video",
          videoUrl: null,
          durationMin: 15,
          contentMd: `# Bancos vetoriais e pgvector

*Transcrição e notas do vídeo.*

Com milhares ou milhões de chunks, comparar a consulta com cada vetor um por um fica lento. Bancos vetoriais resolvem isso com **índices de vizinhos mais próximos aproximados**.

## Busca exata versus aproximada

- **Busca exata (k-NN)**: calcula a distância da consulta para **todos** os vetores e devolve os k mais próximos. Resultado perfeito, custo proporcional ao número de vetores. Para alguns milhares de vetores, isso costuma ser rápido o suficiente.
- **Busca aproximada (ANN, *Approximate Nearest Neighbors*)**: usa um índice para examinar só uma parte dos vetores. É muito mais rápida em grandes volumes, mas **pode deixar de fora** alguns dos verdadeiros vizinhos mais próximos. Existe um compromisso ajustável entre velocidade e qualidade.

## Os dois índices mais comuns

### HNSW (Hierarchical Navigable Small World)

Constrói um **grafo em camadas**: cada vetor é ligado a vizinhos próximos; as camadas superiores têm poucos nós e ligações "longas", as inferiores têm todos os nós. A busca começa no topo e desce refinando, como ir de uma rodovia para ruas locais. Oferece ótima relação velocidade/qualidade nas consultas, ao custo de mais memória e de uma construção mais lenta.

### IVFFlat (Inverted File)

Agrupa os vetores em **listas** (clusters) usando k-means. Na consulta, examina apenas as listas cujos centros estão mais próximos da consulta. Constrói mais rápido e usa menos memória que o HNSW, mas costuma ter qualidade de busca menor para a mesma velocidade. Como os clusters são calculados a partir dos dados existentes, deve ser criado **depois** de a tabela ter dados representativos.

## pgvector: vetores dentro do PostgreSQL

O **pgvector** é uma extensão de código aberto que adiciona um tipo de coluna \`vector\` e operadores de distância ao PostgreSQL.

\`\`\`sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE chunks (
  id          bigserial PRIMARY KEY,
  documento_id bigint NOT NULL,
  conteudo    text NOT NULL,
  embedding   vector(768)          -- número de dimensões do seu modelo
);

CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);
\`\`\`

O **operator class** precisa combinar com o operador usado na consulta: \`vector_cosine_ops\` para \`<=>\` (cosseno), \`vector_l2_ops\` para \`<->\` (L2) e \`vector_ip_ops\` para \`<#>\` (produto interno). Se não combinarem, o índice não é usado.

\`\`\`sql
SELECT id, conteudo
FROM chunks
WHERE documento_id IN (SELECT id FROM documentos WHERE categoria = 'financeiro')
ORDER BY embedding <=> :consulta
LIMIT 5;
\`\`\`

## Por que vetores no banco relacional

A grande vantagem do pgvector é ter vetores **ao lado dos dados de negócio**:

- filtros com SQL comum (categoria, data, permissões do usuário) na mesma consulta;
- JOINs com as tabelas de documentos e usuários;
- transações, backup e controle de acesso que você já tem;
- um serviço a menos para operar.

Bancos vetoriais dedicados podem fazer sentido em volumes muito grandes ou com requisitos específicos de escala, mas para muitas aplicações o PostgreSQL com pgvector é suficiente.

## Atenção com filtros e ANN

Ao combinar um filtro muito restritivo com um índice aproximado, o índice pode devolver os k vizinhos mais próximos **antes** do filtro, e depois do filtro sobrarem poucos ou nenhum resultado. Se o filtro reduz muito o conjunto (por exemplo, os documentos de um único cliente), considere filtrar primeiro e fazer busca exata sobre o subconjunto, ou consulte as opções do pgvector para buscas filtradas.

## Resumo

- Busca exata compara com todos os vetores; ANN troca um pouco de qualidade por muita velocidade.
- HNSW: grafo em camadas, ótima qualidade, mais memória. IVFFlat: clusters, mais leve, crie após carregar os dados.
- No pgvector, o operator class do índice deve combinar com o operador da consulta.
- Vetores no PostgreSQL permitem filtros e JOINs com SQL comum.`,
        },
        {
          title: "O pipeline RAG de ponta a ponta",
          type: "text",
          videoUrl: null,
          durationMin: 16,
          contentMd: `# O pipeline RAG de ponta a ponta

**RAG** (*Retrieval-Augmented Generation*) é um padrão em que, antes de gerar a resposta, o sistema **recupera** trechos relevantes de uma base de documentos e os coloca no prompt do modelo de linguagem. O modelo responde com base nesses trechos, e não apenas no que aprendeu durante o treinamento.

## Por que RAG

- **Conhecimento privado ou recente**: o modelo não conhece seus documentos internos nem fatos posteriores ao seu treinamento.
- **Menos alucinação**: com o texto-fonte à vista, o modelo tem onde se apoiar.
- **Atualização barata**: para mudar o conhecimento, você atualiza documentos, sem retreinar modelo nenhum.
- **Rastreabilidade**: a resposta pode citar de onde veio.

## Fase 1: ingestão (offline)

Executada quando os documentos são adicionados ou alterados:

1. **Carregar**: ler PDFs, páginas, Markdown, tickets.
2. **Limpar**: remover ruído (menus, rodapés repetidos).
3. **Dividir em chunks** com metadados (documento, seção, página).
4. **Gerar embeddings** de cada chunk.
5. **Armazenar** texto, metadados e vetor (por exemplo, em uma tabela com pgvector).

Guarde também um **hash do conteúdo** de cada documento: na próxima ingestão, só documentos alterados precisam de novos embeddings.

## Fase 2: consulta (online)

A cada pergunta do usuário:

1. **Gerar o embedding da pergunta** com o mesmo modelo da ingestão.
2. **Recuperar** os top-k chunks mais similares (k entre 3 e 10 é comum), aplicando filtros de metadados e de permissão.
3. *(Opcional)* **Reordenar** (*reranking*): um modelo mais preciso, como um *cross-encoder*, reavalia os candidatos e reordena. Uma estratégia comum é recuperar 20 a 50 candidatos e manter os 5 melhores após o reranking.
4. **Montar o prompt** com instruções, os chunks recuperados e a pergunta.
5. **Gerar** a resposta.

## Montando o prompt

\`\`\`text
Você é um assistente que responde APENAS com base nos trechos abaixo.
Se a resposta não estiver nos trechos, diga que não encontrou a informação.
Cite a fonte de cada afirmação no formato [fonte: id].

<trechos>
[id: politica-reembolso#2] O reembolso pode ser solicitado em até 7 dias
após a compra, desde que menos de 20% do curso tenha sido assistido.
[id: faq#14] Pagamentos por boleto são reembolsados em até 10 dias úteis.
</trechos>

Pergunta: Posso pedir reembolso depois de assistir metade do curso?
\`\`\`

Elementos essenciais: a instrução de usar **só** o contexto, a permissão explícita para **dizer "não sei"**, o formato de citação e delimitadores claros separando instruções, contexto e pergunta.

## Reescrita da consulta

Em uma conversa, a pergunta "e para boleto?" não faz sentido sozinha. Antes de buscar, um passo comum é pedir ao modelo para **reescrever a pergunta de forma autônoma** usando o histórico: "Qual o prazo de reembolso para pagamentos por boleto?". O embedding da pergunta reescrita encontra chunks muito melhores.

## Onde RAG falha

Quando a resposta está errada, descubra **em qual etapa** falhou:

- **Recuperação**: o chunk certo não estava entre os top-k. Causas: chunking ruim, consulta ambígua, modelo de embedding fraco para o idioma, k pequeno.
- **Geração**: o chunk certo estava no contexto, mas o modelo o ignorou, interpretou errado ou misturou com conhecimento próprio.
- **Ingestão**: o documento nem foi indexado, ou o texto foi extraído mal de um PDF (tabelas embaralhadas, por exemplo).

Registrar (logar) a pergunta, os chunks recuperados e a resposta é o que torna esse diagnóstico possível.

## Contexto demais também atrapalha

Enviar 50 chunks "por garantia" aumenta custo e latência e pode **piorar** a resposta: modelos tendem a aproveitar pior informações enterradas no meio de contextos muito longos. Prefira poucos chunks bem escolhidos.

## Resumo

- RAG = recuperar trechos relevantes e gerar a resposta com base neles.
- Ingestão: carregar, limpar, chunking, embeddings, armazenar. Consulta: embedding da pergunta, top-k, reranking opcional, prompt, geração.
- O prompt deve restringir a resposta ao contexto, permitir "não sei" e pedir citações.
- Diagnostique falhas separando recuperação, geração e ingestão.`,
        },
        {
          title: "Citações e grounding: respostas verificáveis",
          type: "text",
          videoUrl: null,
          durationMin: 12,
          contentMd: `# Citações e grounding: respostas verificáveis

**Grounding** (ancoragem) é a propriedade de uma resposta estar **sustentada pelas fontes** fornecidas, e não pela "memória" do modelo ou por invenção. Uma **alucinação** é uma afirmação que parece plausível mas não tem respaldo nas fontes nem nos fatos.

Citações são o mecanismo que torna o grounding **verificável**: o usuário (ou um programa) pode conferir se a fonte realmente diz o que a resposta afirma.

## Níveis de citação

1. **Lista de fontes no final**: "Fontes: Política de reembolso, FAQ". Fácil, mas não diz qual afirmação veio de onde.
2. **Citação por afirmação**: cada frase indica sua fonte, como em "[fonte: faq#14]".
3. **Citação com trecho literal**: a resposta inclui a **citação exata** (*verbatim*) do trecho que a sustenta. É o nível mais verificável.

## Por que citação literal é poderosa

Com um trecho literal, a verificação pode ser **automática**: basta checar se o texto citado aparece, caractere por caractere (após normalizar espaços e maiúsculas), no chunk indicado.

\`\`\`python
import re

def normalizar(t: str) -> str:
    return re.sub(r"\\s+", " ", t).strip().lower()

def citacao_valida(citacao: str, chunk: str) -> bool:
    return normalizar(citacao) in normalizar(chunk)
\`\`\`

Se a citação não for encontrada, o sistema pode descartá-la, pedir ao modelo para corrigir ou marcar a resposta como não verificada. Isso pega um tipo comum de erro: o modelo "parafraseia" uma fonte e muda o sentido, ou atribui uma frase a um documento que não a contém.

## Saída estruturada

Pedir a resposta em um formato estruturado (JSON com um esquema definido) facilita a verificação:

\`\`\`json
{
  "resposta": "Não. O reembolso só vale se menos de 20% do curso foi assistido.",
  "citacoes": [
    {
      "fonte": "politica-reembolso#2",
      "trecho": "desde que menos de 20% do curso tenha sido assistido"
    }
  ],
  "encontrado": true
}
\`\`\`

O campo \`encontrado\` dá ao modelo uma saída honesta quando o contexto não contém a resposta.

## Ensinando o modelo a dizer "não sei"

Modelos tendem a querer ajudar e podem completar lacunas com conhecimento geral. Para reduzir isso:

- Instrua explicitamente: "Se a resposta não estiver nos trechos, diga que não encontrou."
- Dê o **formato** da recusa, para que a interface possa tratá-la (por exemplo, sugerir outra fonte ou um atendente).
- Evite instruções contraditórias como "sempre dê uma resposta completa".
- Teste com perguntas **fora do escopo** de propósito: um bom sistema deve recusar.

## Fidelidade versus correção

Duas propriedades diferentes:

- **Fidelidade** (*faithfulness*): a resposta é consistente com os trechos fornecidos?
- **Correção**: a resposta é verdadeira no mundo?

Se o documento-fonte estiver desatualizado, uma resposta perfeitamente fiel pode estar errada. Por isso a curadoria e a atualização dos documentos fazem parte da qualidade de um sistema RAG.

## Boas práticas de interface

- Mostre as citações de forma clicável, levando ao documento ou à seção de origem.
- Destaque o trecho citado dentro da fonte.
- Deixe claro quando a resposta **não** foi encontrada nas fontes, em vez de esconder isso.

## Resumo

- Grounding é a resposta estar sustentada pelas fontes; alucinação é afirmação sem respaldo.
- Citações com trecho literal permitem verificação automática por correspondência de texto.
- Saída estruturada e um campo de "não encontrado" tornam a recusa explícita e tratável.
- Fidelidade às fontes não garante correção: as fontes também precisam estar certas.`,
        },
      ],
    },
    {
      title: "Avaliação e decisões",
      lessons: [
        {
          title: "Avaliando a recuperação: recall@k, precisão e MRR",
          type: "text",
          videoUrl: null,
          durationMin: 14,
          contentMd: `# Avaliando a recuperação: recall@k, precisão e MRR

"Parece funcionar" não é uma métrica. Para melhorar um sistema RAG — trocar o tamanho do chunk, o modelo de embedding, o valor de k — você precisa **medir** a recuperação de forma repetível.

## O conjunto de avaliação (golden set)

Monte uma lista de perguntas realistas e, para cada uma, os chunks (ou documentos) que **realmente** contêm a resposta:

| Pergunta | Chunks relevantes |
|---|---|
| Qual o prazo de reembolso? | politica-reembolso#2 |
| Boleto é reembolsado em quanto tempo? | faq#14 |
| Posso transferir minha matrícula? | politica-matricula#5, faq#22 |

Dicas:

- Comece com 30 a 100 perguntas; já é suficiente para comparar alternativas.
- Use perguntas **reais** de usuários quando possível, com variedade de formulações.
- Inclua perguntas difíceis: sinônimos, termos exatos (códigos), perguntas que exigem dois documentos.
- Inclua perguntas **sem resposta** na base, para testar a recusa.
- Um modelo de linguagem pode ajudar a gerar perguntas a partir dos chunks, mas revise-as manualmente.

## Recall@k

**Recall@k** responde: *dos chunks relevantes, que fração apareceu entre os k primeiros resultados?*

recall@k = (relevantes entre os top-k) / (total de relevantes)

Exemplo: para "Posso transferir minha matrícula?" existem 2 chunks relevantes. Se os top-5 contêm um deles, recall@5 = 1/2 = **0,5**. Calcula-se o valor para cada pergunta e tira-se a **média**.

Uma variante simples e muito usada é o **hit rate@k**: a fração de perguntas em que **pelo menos um** chunk relevante apareceu no top-k.

Por que recall é a métrica principal em RAG? Porque, se o chunk certo **não foi recuperado**, o modelo gerador não tem como responder corretamente. Recall@k mede exatamente se a informação chegou ao contexto.

\`\`\`python
def recall_at_k(recuperados, relevantes, k):
    top = set(recuperados[:k])
    return len(top & set(relevantes)) / len(relevantes)

def media_recall(avaliacao, buscar, k=5):
    valores = [recall_at_k(buscar(p["pergunta"]), p["relevantes"], k)
               for p in avaliacao]
    return sum(valores) / len(valores)
\`\`\`

## Precision@k

**Precision@k**: *dos k resultados, que fração é relevante?* Se 1 dos 5 resultados é relevante, precision@5 = 0,2. Precisão baixa significa enviar ao modelo muito texto irrelevante, aumentando custo e o risco de distração. Existe um compromisso: aumentar k geralmente **sobe o recall e baixa a precisão**.

## MRR: a posição importa

**MRR** (*Mean Reciprocal Rank*, posição recíproca média) considera **onde** aparece o primeiro resultado relevante. Para cada pergunta, calcula-se 1 / posição do primeiro relevante:

- relevante na posição 1 → 1
- na posição 2 → 0,5
- na posição 4 → 0,25
- não apareceu → 0

O MRR é a média desses valores. Ele é útil quando você só usa os primeiros resultados ou quando a ordem influencia o modelo.

## Como usar as métricas

1. Defina uma **linha de base**: configuração atual, recall@5 = 0,72, por exemplo.
2. Mude **uma coisa por vez** (tamanho do chunk, busca híbrida, reranking).
3. Rode a avaliação e compare. Mantenha a mudança só se melhorar.
4. Acompanhe o **custo** junto: um reranker pode subir o recall e também a latência.

## E a geração?

Recuperação boa não garante resposta boa. A geração costuma ser avaliada separadamente, com critérios como **fidelidade** às fontes, **relevância** da resposta para a pergunta e **validade das citações** — às vezes com um segundo modelo atuando como avaliador (*LLM-as-a-judge*), cujos julgamentos devem ser conferidos por amostragem humana.

## Resumo

- Crie um golden set com perguntas e os chunks relevantes de cada uma.
- Recall@k: fração dos relevantes que apareceu no top-k — a métrica mais importante para RAG.
- Precision@k mede o ruído; MRR mede a posição do primeiro acerto.
- Mude uma variável por vez e compare com a linha de base.`,
        },
        {
          title: "Quando NÃO usar RAG",
          type: "video",
          videoUrl: null,
          durationMin: 12,
          contentMd: `# Quando NÃO usar RAG

*Transcrição e notas do vídeo.*

RAG virou quase sinônimo de "colocar IA nos documentos". Mas ele adiciona peças móveis — chunking, embeddings, banco vetorial, avaliação de recuperação — e cada uma pode falhar. Nesta aula vemos quando uma solução mais simples é melhor.

## 1. O conteúdo cabe no contexto

Modelos modernos aceitam **janelas de contexto** de dezenas ou centenas de milhares de tokens. Se toda a sua base de conhecimento — ou toda a parte relevante para uma pergunta — cabe com folga no contexto, você pode simplesmente **enviar o texto inteiro**.

Vantagens:

- **Nenhum erro de recuperação**: não existe o risco de o chunk certo ficar de fora.
- **Contexto completo**: o modelo vê o documento inteiro, inclusive o que vem antes e depois de cada trecho.
- **Menos infraestrutura**: sem embeddings, sem índice, sem reindexação quando algo muda.

Custos a considerar: cada chamada envia mais tokens (custo e latência maiores). Recursos como **cache de contexto**, oferecidos por vários provedores, reduzem esse custo quando o mesmo conteúdo se repete entre chamadas.

## 2. Roteamento por descrições: um meio-termo

Quando a base é um conjunto de **unidades bem definidas** — aulas de um curso, artigos de uma política, capítulos de um manual — existe uma alternativa elegante:

1. Gere (uma única vez, com um modelo de linguagem) uma **descrição curta** de cada unidade: do que trata, quais termos e conceitos cobre.
2. Na pergunta, envie ao modelo o **catálogo de descrições** e peça para escolher as unidades relevantes.
3. Envie as **unidades completas** escolhidas como contexto para responder.

Isso aproveita a **estrutura natural** do conteúdo: as unidades já são "chunks" coerentes, escritos por humanos. A escolha é feita por um modelo que entende a pergunta, e não só por proximidade de vetores. E o processo é fácil de depurar: dá para ver exatamente quais unidades foram escolhidas e por quê. A limitação é o tamanho do catálogo: ele também precisa caber no contexto.

## 3. Os dados são estruturados

Perguntas como "quantos alunos concluíram o curso de SQL em março?" são de **agregação** sobre dados tabulares. Busca vetorial recupera trechos parecidos com a pergunta; ela não **soma, conta nem filtra** com exatidão. Para isso, a ferramenta certa é uma consulta SQL — eventualmente gerada pelo modelo e executada de forma controlada, com permissões somente de leitura.

## 4. A pergunta exige o documento inteiro

"Resuma este contrato" ou "liste todas as cláusulas de multa" precisam de **cobertura total**, não dos top-5 trechos mais similares. RAG recupera fragmentos; para tarefas de resumo ou varredura completa, envie o documento inteiro (ou processe-o em partes e combine os resultados).

## 5. Busca exata resolve

Se os usuários procuram códigos, números de pedido ou nomes exatos, uma busca por palavras-chave ou um filtro no banco é mais precisa, mais barata e mais previsível que embeddings.

## Checklist de decisão

Pergunte, nesta ordem:

1. **O conteúdo relevante cabe no contexto?** → Envie tudo.
2. **O conteúdo tem unidades naturais e um catálogo que cabe no contexto?** → Roteamento por descrições.
3. **A pergunta é sobre números ou filtros em dados tabulares?** → SQL.
4. **A tarefa exige cobertura total do documento?** → Documento inteiro ou processamento em partes.
5. **A base é grande, heterogênea e muda com frequência, e as perguntas são pontuais?** → Agora sim, RAG.

## RAG continua valioso

Para milhares de documentos, bases que crescem sem parar, ou quando o custo de enviar tudo a cada pergunta é proibitivo, RAG é a escolha certa. O ponto não é evitar RAG, e sim **escolher a solução mais simples que resolve o problema** — e medir para confirmar.

## Resumo

- Se o conteúdo cabe no contexto, enviar tudo elimina erros de recuperação.
- Roteamento por descrições aproveita a estrutura natural de conteúdos organizados em unidades.
- Dados estruturados pedem SQL; tarefas de cobertura total pedem o documento inteiro.
- Use RAG quando a base é grande demais e as perguntas são pontuais.`,
        },
      ],
    },
  ],
};

const track: SeedTrack = {
  slug: "focus",
  name: "Focus",
  tagline: "Mão na massa com dados: do SQL ao RAG.",
  description:
    "A jornada de profundidade da plataforma. Em três cursos práticos de nível intermediário você aprende a consultar e medir com SQL, analisar dados com Python e pandas, e construir busca semântica e sistemas RAG — sempre com exemplos concretos que você pode adaptar ao seu trabalho.",
  position: 2,
  courses: [sqlCourse, pythonCourse, ragCourse],
};

export default track;
