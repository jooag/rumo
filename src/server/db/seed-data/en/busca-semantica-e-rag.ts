import type { SeedCourseEn } from "../types";

const course: SeedCourseEn = {
  slug: "busca-semantica-e-rag",
  title: "Semantic Search and RAG",
  summary:
    "Understand embeddings, vector search, and RAG to build assistants that answer based on documents — and know when not to use RAG.",
  descriptionMd: `Language models know a lot, but they don't know your company's documents, and sometimes they make up answers with total confidence. **RAG** (*Retrieval-Augmented Generation*) solves this by retrieving the relevant passages and handing them to the model along with the question.

In this course you build the intuition behind **embeddings** and **cosine similarity**, learn to split documents into chunks, understand how vector databases like **pgvector** work, and put together a complete RAG pipeline with verifiable citations.

Finally, you learn to measure retrieval quality with metrics such as **recall@k** and, just as important, to recognize when RAG is the wrong tool — for example, when all the content fits in the model's context window.`,
  starterQuestions: [
    "What is cosine similarity and why is it used with embeddings?",
    "What chunk size should I use and what is the overlap for?",
    "When is RAG not worth using?",
  ],
  modules: [
    {
      title: "Embeddings and similarity",
      lessons: [
        {
          title: "Embeddings: turning text into vectors",
          contentMd: `# Embeddings: turning text into vectors

*Video transcript and notes.*

In this lesson we'll understand the central piece of semantic search: the **embedding**.

## The problem with keyword search

Imagine a help center with the article "How to reset your password." A user searches for: **"I forgot my login, I can't get in"**. A keyword search looks for terms in common — and there are none. The right article doesn't show up.

Lexical (word-based) search is great for exact terms, such as product codes, proper names, and acronyms. But it doesn't understand **meaning**: synonyms, paraphrases, and questions phrased differently slip through.

## What an embedding is

An **embedding** is a list of numbers — a **vector** — that represents the meaning of a text. An **embedding model** (a neural network trained for this) takes a text and returns a vector with a fixed number of dimensions, typically from a few hundred to a few thousand (values like 384, 768, 1024, or 1536 are common).

The fundamental property: **texts with similar meanings produce vectors that are close together** in the space. "I forgot my password" and "how do I recover access to my account" end up close; "carrot cake recipe" ends up far from both.

## A geometric intuition

Picture a map with only two dimensions. Each sentence becomes a point. Sentences about finance cluster in one region, sentences about sports in another. Real embeddings do the same, but in hundreds of dimensions, capturing many aspects of meaning at once — topic, intent, tone. The individual dimensions usually **have no interpretable meaning**; what matters is the distances between the vectors.

## Semantic search in three steps

1. **Indexing**: generate the embedding of each document (or each piece of a document) and store it.
2. **Query**: generate the embedding of the user's question **with the same model**.
3. **Comparison**: find the document vectors closest to the question's vector.

## Important practical rules

- **Use the same model for documents and queries.** Vectors from different models live in different spaces and are not comparable. If you switch models, you need to regenerate the embeddings for all documents.
- **Some models distinguish the type of input**, asking you to indicate whether the text is a query or a document. Follow the documentation of the model you choose.
- **Embeddings have an input size limit.** Texts that are too long are truncated or rejected, and even when they fit, a single vector for a huge document "dilutes" the topics. That's why we split documents into pieces (chunks), the subject of an upcoming lesson.
- **Consider the language.** For content in Portuguese, prefer multilingual models that perform well in that language.

## Semantics doesn't replace everything

Semantic search can fail precisely where lexical search shines: a code like "ERRO-4012" or a rare name may not have a distinctive embedding. That's why many systems use **hybrid search**: they combine keyword search (for example, BM25) with vector search and merge the results.

## Summary

- An embedding is a vector that represents the meaning of a text.
- Texts with similar meanings produce vectors that are close together.
- Documents and queries must use the same embedding model.
- Hybrid search combines the best of lexical and semantic search.`,
        },
        {
          title: "Cosine similarity in practice",
          contentMd: `# Cosine similarity in practice

If embeddings are vectors, we need a way to measure **how close** two vectors are. The most widely used measure is **cosine similarity**.

## The idea

Cosine similarity measures the **angle** between two vectors, ignoring their lengths:

- vectors pointing in the **same direction**: angle 0°, cosine **1**;
- **perpendicular** vectors: angle 90°, cosine **0**;
- vectors in **opposite directions**: angle 180°, cosine **-1**.

In practice, with text embeddings, the values tend to fall within a narrow positive range, and what matters is the **ranking**: the most similar document is the one with the highest cosine.

## The formula

For vectors A and B:

**cos(A, B) = (A · B) / (‖A‖ × ‖B‖)**

- **A · B** is the **dot product**: the sum of the element-wise products.
- **‖A‖** is the **norm** (length) of the vector: the square root of the sum of the squares of its elements.

### Worked example

A = [1, 2, 2] and B = [2, 1, 2]

- A · B = 1×2 + 2×1 + 2×2 = 8
- ‖A‖ = √(1 + 4 + 4) = 3
- ‖B‖ = √(4 + 1 + 4) = 3
- cos = 8 / 9 ≈ **0.889**

## In Python

\`\`\`python
import numpy as np

def cosine(a, b):
    a, b = np.asarray(a), np.asarray(b)
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))

print(cosine([1, 2, 2], [2, 1, 2]))  # 0.888...
\`\`\`

To compare a query with many documents at once:

\`\`\`python
docs = np.array(embedding_list)               # matrix (n_docs, dimensions)
docs = docs / np.linalg.norm(docs, axis=1, keepdims=True)
q = query / np.linalg.norm(query)
scores = docs @ q                              # one score per document
top_k = np.argsort(-scores)[:5]                # indices of the 5 most similar
\`\`\`

## Normalization: cosine becomes the dot product

If all vectors are **normalized** to length 1, the denominator of the formula equals 1 and **cosine similarity is equal to the dot product**. That's why it's common to normalize embeddings when saving them: the calculation becomes cheaper. Many embedding models already return normalized vectors — check the documentation.

## Similarity versus distance

Vector databases often work with **distances** (the smaller, the closer) instead of similarities:

- **Cosine distance** = 1 − cosine similarity (ranges from 0 to 2).
- **Euclidean distance (L2)**: the length of the straight line between the points.
- **Inner product**: equivalent to cosine when the vectors are normalized.

For normalized vectors, all three produce **the same ranking** of results. In **pgvector**, PostgreSQL's vector extension, the operators are:

| Operator | Measure |
|---|---|
| \`<->\` | Euclidean distance (L2) |
| \`<=>\` | cosine distance |
| \`<#>\` | **negative** inner product (negative so that "smaller = closer") |

\`\`\`sql
SELECT id, content, 1 - (embedding <=> :query) AS similarity
FROM chunks
ORDER BY embedding <=> :query
LIMIT 5;
\`\`\`

## Beware of fixed thresholds

It's tempting to say "above 0.8 is relevant." But the scale of the scores **varies between models**: one model may give 0.75 for very similar texts, another 0.9. If you need a threshold (for example, to answer "I didn't find anything relevant"), calibrate it with real examples from your own dataset and model.

## Summary

- Cosine similarity measures the angle between vectors: 1 is the same direction, 0 perpendicular, -1 opposite.
- With normalized vectors, cosine = dot product, and cosine, L2, and inner product rank the same way.
- In pgvector, \`<=>\` is cosine distance, \`<->\` is L2, and \`<#>\` is negative inner product.
- Similarity thresholds depend on the model and need to be calibrated.`,
        },
        {
          title: "Chunking: how to split documents",
          contentMd: `# Chunking: how to split documents

**Chunking** is splitting documents into smaller pieces (**chunks**) before generating embeddings. It's one of the decisions that most affect the quality of a RAG system — often more than the choice of model.

## Why split

1. **Input limit**: embedding models accept a maximum number of tokens.
2. **Precision**: a vector for a 40-page document is an "average" of many topics and isn't close to any specific question. A chunk about a single topic is much easier to find.
3. **Lean context**: the generator model receives only the relevant passages, spending fewer tokens and with less distraction.

## The size dilemma

- **Small chunks** (one or two sentences): precise embeddings, but they lose context. The chunk "It costs twice as much" doesn't say what "it" is.
- **Large chunks** (several pages): rich context, but the embedding gets diluted and you send irrelevant text to the model.

A common starting point is somewhere between **200 and 800 tokens** per chunk, adjusted based on evaluation (we'll see recall@k later). There's no universal size: short factual questions favor smaller chunks; questions that require explanation favor larger chunks.

## Strategies

### 1. Fixed size with overlap

Cuts the text every N tokens (or characters), with an **overlap** between consecutive chunks — for example, 500-token chunks with 50 to 100 tokens of overlap.

\`\`\`python
def fixed_chunks(tokens, size=500, overlap=75):
    step = size - overlap
    return [tokens[i:i + size] for i in range(0, len(tokens), step)]
\`\`\`

The overlap prevents an idea cut in the middle from being incomplete in both chunks. It's simple and predictable, but ignores the structure of the text.

### 2. Recursive splitting by separators

Tries to split first by the "largest" separators (paragraphs, \`\\n\\n\`), then by lines, then by sentences, and only cuts in the middle of a sentence as a last resort. It respects natural boundaries better and is a good default for running text.

### 3. By document structure

Uses the existing structure: Markdown headings, HTML sections, clauses of a contract, questions in an FAQ, functions in source code. Each section becomes a chunk (very long sections are subdivided). When the document is well structured, this is usually the best strategy.

### 4. Semantic chunking

Generates embeddings sentence by sentence and cuts where the similarity between neighboring sentences drops sharply, indicating a change of topic. It produces cohesive chunks, but is more expensive and harder to debug.

## Enrich chunks with metadata

Store with each chunk:

- **source**: document id, title, URL, page or section number;
- **position**: the chunk's order in the document (lets you fetch its neighbors);
- **filter attributes**: date, author, category, access permissions.

A simple and effective technique is to **prefix the chunk with the document and section title** before generating the embedding: "Refund policy > Deadlines: A refund can be requested within 7 days...". The chunk then carries the context it would lose in isolation.

Metadata is also essential for **citations**: without knowing where the chunk came from, you can't show the source to the user.

## Other techniques

- **Small-to-big**: search with small, precise chunks, but send the model the larger passage (the section or the neighboring chunks) that contains the result.
- **Pre-cleaning**: remove repeated headers and footers, navigation menus, and cookie notices. Repeated noise produces useless chunks that pollute the results.

## Summary

- Chunking improves precision and respects the limits of embedding models.
- Size is a trade-off between precision and context; start at 200–800 tokens and evaluate.
- Strategies: fixed size with overlap, recursive by separators, by structure, semantic.
- Metadata and title prefixes make chunks findable and citable.`,
        },
      ],
    },
    {
      title: "The RAG pipeline",
      lessons: [
        {
          title: "Vector databases and pgvector",
          contentMd: `# Vector databases and pgvector

*Video transcript and notes.*

With thousands or millions of chunks, comparing the query with each vector one by one gets slow. Vector databases solve this with **approximate nearest neighbor indexes**.

## Exact versus approximate search

- **Exact search (k-NN)**: calculates the distance from the query to **all** vectors and returns the k closest. Perfect result, with cost proportional to the number of vectors. For a few thousand vectors, this is usually fast enough.
- **Approximate search (ANN, *Approximate Nearest Neighbors*)**: uses an index to examine only part of the vectors. It's much faster at large volumes, but **may leave out** some of the true nearest neighbors. There's an adjustable trade-off between speed and quality.

## The two most common indexes

### HNSW (Hierarchical Navigable Small World)

Builds a **layered graph**: each vector is linked to nearby neighbors; the upper layers have few nodes and "long" links, the lower layers have all the nodes. The search starts at the top and goes down, refining, like going from a highway to local streets. It offers an excellent speed/quality ratio for queries, at the cost of more memory and slower construction.

### IVFFlat (Inverted File)

Groups the vectors into **lists** (clusters) using k-means. At query time, it examines only the lists whose centers are closest to the query. It builds faster and uses less memory than HNSW, but tends to have lower search quality for the same speed. Since the clusters are calculated from the existing data, it should be created **after** the table has representative data.

## pgvector: vectors inside PostgreSQL

**pgvector** is an open-source extension that adds a \`vector\` column type and distance operators to PostgreSQL.

\`\`\`sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE chunks (
  id          bigserial PRIMARY KEY,
  document_id bigint NOT NULL,
  content     text NOT NULL,
  embedding   vector(768)          -- number of dimensions of your model
);

CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);
\`\`\`

The **operator class** must match the operator used in the query: \`vector_cosine_ops\` for \`<=>\` (cosine), \`vector_l2_ops\` for \`<->\` (L2), and \`vector_ip_ops\` for \`<#>\` (inner product). If they don't match, the index isn't used.

\`\`\`sql
SELECT id, content
FROM chunks
WHERE document_id IN (SELECT id FROM documents WHERE category = 'finance')
ORDER BY embedding <=> :query
LIMIT 5;
\`\`\`

## Why vectors in the relational database

The big advantage of pgvector is having vectors **alongside the business data**:

- filters with regular SQL (category, date, user permissions) in the same query;
- JOINs with the documents and users tables;
- the transactions, backups, and access control you already have;
- one less service to operate.

Dedicated vector databases can make sense at very large volumes or with specific scaling requirements, but for many applications PostgreSQL with pgvector is enough.

## Watch out for filters and ANN

When you combine a very restrictive filter with an approximate index, the index may return the k nearest neighbors **before** the filter, and after the filter few or no results remain. If the filter shrinks the set a lot (for example, the documents of a single customer), consider filtering first and doing an exact search over the subset, or check pgvector's options for filtered searches.

## Summary

- Exact search compares against all vectors; ANN trades a little quality for a lot of speed.
- HNSW: layered graph, excellent quality, more memory. IVFFlat: clusters, lighter, create it after loading the data.
- In pgvector, the index's operator class must match the query's operator.
- Vectors in PostgreSQL allow filters and JOINs with regular SQL.`,
        },
        {
          title: "The RAG pipeline end to end",
          contentMd: `# The RAG pipeline end to end

**RAG** (*Retrieval-Augmented Generation*) is a pattern in which, before generating the answer, the system **retrieves** relevant passages from a document base and puts them in the language model's prompt. The model answers based on these passages, and not only on what it learned during training.

## Why RAG

- **Private or recent knowledge**: the model doesn't know your internal documents or facts that came after its training.
- **Less hallucination**: with the source text in view, the model has something to rely on.
- **Cheap updates**: to change the knowledge, you update documents, without retraining any model.
- **Traceability**: the answer can cite where it came from.

## Phase 1: ingestion (offline)

Run when documents are added or changed:

1. **Load**: read PDFs, pages, Markdown, tickets.
2. **Clean**: remove noise (menus, repeated footers).
3. **Split into chunks** with metadata (document, section, page).
4. **Generate embeddings** for each chunk.
5. **Store** text, metadata, and vector (for example, in a table with pgvector).

Also store a **content hash** for each document: on the next ingestion, only changed documents need new embeddings.

## Phase 2: query (online)

For each user question:

1. **Generate the embedding of the question** with the same model used in ingestion.
2. **Retrieve** the top-k most similar chunks (k between 3 and 10 is common), applying metadata and permission filters.
3. *(Optional)* **Rerank**: a more precise model, such as a *cross-encoder*, re-evaluates the candidates and reorders them. A common strategy is to retrieve 20 to 50 candidates and keep the best 5 after reranking.
4. **Build the prompt** with instructions, the retrieved chunks, and the question.
5. **Generate** the answer.

## Building the prompt

\`\`\`text
You are an assistant that answers ONLY based on the passages below.
If the answer is not in the passages, say that you could not find the information.
Cite the source of each statement in the format [source: id].

<passages>
[id: refund-policy#2] A refund can be requested within 7 days
of purchase, provided that less than 20% of the course has been watched.
[id: faq#14] Boleto payments are refunded within 10 business days.
</passages>

Question: Can I ask for a refund after watching half of the course?
\`\`\`

Essential elements: the instruction to use **only** the context, explicit permission to **say "I don't know"**, the citation format, and clear delimiters separating instructions, context, and question.

## Query rewriting

In a conversation, the question "and for boleto?" doesn't make sense on its own. Before searching, a common step is to ask the model to **rewrite the question as a standalone question** using the history: "What is the refund deadline for boleto payments?". The embedding of the rewritten question finds much better chunks.

## Where RAG fails

When the answer is wrong, find out **at which stage** it failed:

- **Retrieval**: the right chunk wasn't among the top-k. Causes: poor chunking, an ambiguous query, an embedding model that's weak for the language, a small k.
- **Generation**: the right chunk was in the context, but the model ignored it, misinterpreted it, or mixed it with its own knowledge.
- **Ingestion**: the document wasn't even indexed, or the text was poorly extracted from a PDF (scrambled tables, for example).

Recording (logging) the question, the retrieved chunks, and the answer is what makes this diagnosis possible.

## Too much context also gets in the way

Sending 50 chunks "just in case" increases cost and latency and can make the answer **worse**: models tend to make poorer use of information buried in the middle of very long contexts. Prefer a few well-chosen chunks.

## Summary

- RAG = retrieve relevant passages and generate the answer based on them.
- Ingestion: load, clean, chunk, embed, store. Query: embed the question, top-k, optional reranking, prompt, generation.
- The prompt should restrict the answer to the context, allow "I don't know," and ask for citations.
- Diagnose failures by separating retrieval, generation, and ingestion.`,
        },
        {
          title: "Citations and grounding: verifiable answers",
          contentMd: `# Citations and grounding: verifiable answers

**Grounding** is the property of an answer being **supported by the sources** provided, and not by the model's "memory" or by invention. A **hallucination** is a statement that seems plausible but has no support in the sources or in the facts.

Citations are the mechanism that makes grounding **verifiable**: the user (or a program) can check whether the source really says what the answer claims.

## Levels of citation

1. **List of sources at the end**: "Sources: Refund policy, FAQ". Easy, but it doesn't say which statement came from where.
2. **Per-statement citation**: each sentence indicates its source, as in "[source: faq#14]".
3. **Citation with a literal excerpt**: the answer includes the **exact quote** (*verbatim*) of the passage that supports it. This is the most verifiable level.

## Why literal quotes are powerful

With a literal excerpt, verification can be **automatic**: you just check whether the quoted text appears, character by character (after normalizing whitespace and case), in the indicated chunk.

\`\`\`python
import re

def normalize(t: str) -> str:
    return re.sub(r"\\s+", " ", t).strip().lower()

def valid_citation(citation: str, chunk: str) -> bool:
    return normalize(citation) in normalize(chunk)
\`\`\`

If the quote isn't found, the system can discard it, ask the model to correct it, or mark the answer as unverified. This catches a common type of error: the model "paraphrases" a source and changes its meaning, or attributes a sentence to a document that doesn't contain it.

## Structured output

Asking for the answer in a structured format (JSON with a defined schema) makes verification easier:

\`\`\`json
{
  "answer": "No. The refund only applies if less than 20% of the course has been watched.",
  "citations": [
    {
      "source": "refund-policy#2",
      "excerpt": "provided that less than 20% of the course has been watched"
    }
  ],
  "found": true
}
\`\`\`

The \`found\` field gives the model an honest way out when the context doesn't contain the answer.

## Teaching the model to say "I don't know"

Models tend to want to help and may fill gaps with general knowledge. To reduce this:

- Instruct explicitly: "If the answer is not in the passages, say that you couldn't find it."
- Give the **format** of the refusal, so the interface can handle it (for example, suggesting another source or a support agent).
- Avoid contradictory instructions like "always give a complete answer."
- Test with **out-of-scope** questions on purpose: a good system should refuse.

## Faithfulness versus correctness

Two different properties:

- **Faithfulness**: is the answer consistent with the passages provided?
- **Correctness**: is the answer true in the real world?

If the source document is outdated, a perfectly faithful answer can be wrong. That's why curating and updating the documents is part of the quality of a RAG system.

## Interface best practices

- Show citations as clickable links that lead to the source document or section.
- Highlight the quoted excerpt within the source.
- Make it clear when the answer was **not** found in the sources, instead of hiding it.

## Summary

- Grounding means the answer is supported by the sources; a hallucination is an unsupported statement.
- Citations with a literal excerpt allow automatic verification by text matching.
- Structured output and a "not found" field make refusal explicit and manageable.
- Faithfulness to the sources doesn't guarantee correctness: the sources also need to be right.`,
        },
      ],
    },
    {
      title: "Evaluation and decisions",
      lessons: [
        {
          title: "Evaluating retrieval: recall@k, precision, and MRR",
          contentMd: `# Evaluating retrieval: recall@k, precision, and MRR

"It seems to work" is not a metric. To improve a RAG system — changing the chunk size, the embedding model, the value of k — you need to **measure** retrieval in a repeatable way.

## The evaluation set (golden set)

Put together a list of realistic questions and, for each one, the chunks (or documents) that **actually** contain the answer:

| Question | Relevant chunks |
|---|---|
| What is the refund deadline? | refund-policy#2 |
| How long does a boleto refund take? | faq#14 |
| Can I transfer my enrollment? | enrollment-policy#5, faq#22 |

Tips:

- Start with 30 to 100 questions; that's already enough to compare alternatives.
- Use **real** user questions when possible, with a variety of phrasings.
- Include hard questions: synonyms, exact terms (codes), questions that require two documents.
- Include questions **with no answer** in the base, to test refusal.
- A language model can help generate questions from the chunks, but review them manually.

## Recall@k

**Recall@k** answers: *of the relevant chunks, what fraction appeared among the first k results?*

recall@k = (relevant among the top-k) / (total relevant)

Example: for "Can I transfer my enrollment?" there are 2 relevant chunks. If the top-5 contains one of them, recall@5 = 1/2 = **0.5**. You calculate the value for each question and take the **average**.

A simple and widely used variant is **hit rate@k**: the fraction of questions in which **at least one** relevant chunk appeared in the top-k.

Why is recall the main metric in RAG? Because if the right chunk **wasn't retrieved**, the generator model has no way to answer correctly. Recall@k measures exactly whether the information made it into the context.

\`\`\`python
def recall_at_k(retrieved, relevant, k):
    top = set(retrieved[:k])
    return len(top & set(relevant)) / len(relevant)

def mean_recall(eval_set, search, k=5):
    values = [recall_at_k(search(p["question"]), p["relevant"], k)
              for p in eval_set]
    return sum(values) / len(values)
\`\`\`

## Precision@k

**Precision@k**: *of the k results, what fraction is relevant?* If 1 of the 5 results is relevant, precision@5 = 0.2. Low precision means sending the model a lot of irrelevant text, increasing cost and the risk of distraction. There's a trade-off: increasing k usually **raises recall and lowers precision**.

## MRR: position matters

**MRR** (*Mean Reciprocal Rank*) considers **where** the first relevant result appears. For each question, you calculate 1 / position of the first relevant result:

- relevant at position 1 → 1
- at position 2 → 0.5
- at position 4 → 0.25
- didn't appear → 0

MRR is the average of these values. It's useful when you only use the first results or when the order influences the model.

## How to use the metrics

1. Define a **baseline**: the current configuration, recall@5 = 0.72, for example.
2. Change **one thing at a time** (chunk size, hybrid search, reranking).
3. Run the evaluation and compare. Keep the change only if it improves things.
4. Track the **cost** as well: a reranker can raise recall and also latency.

## What about generation?

Good retrieval doesn't guarantee a good answer. Generation is usually evaluated separately, with criteria such as **faithfulness** to the sources, **relevance** of the answer to the question, and **citation validity** — sometimes with a second model acting as the evaluator (*LLM-as-a-judge*), whose judgments should be checked by human sampling.

## Summary

- Create a golden set with questions and the relevant chunks for each one.
- Recall@k: the fraction of relevant chunks that appeared in the top-k — the most important metric for RAG.
- Precision@k measures noise; MRR measures the position of the first hit.
- Change one variable at a time and compare with the baseline.`,
        },
        {
          title: "When NOT to use RAG",
          contentMd: `# When NOT to use RAG

*Video transcript and notes.*

RAG has become almost synonymous with "putting AI on top of documents." But it adds moving parts — chunking, embeddings, a vector database, retrieval evaluation — and each one can fail. In this lesson we look at when a simpler solution is better.

## 1. The content fits in the context

Modern models accept **context windows** of tens or hundreds of thousands of tokens. If your whole knowledge base — or the whole part relevant to a question — fits comfortably in the context, you can simply **send the entire text**.

Advantages:

- **No retrieval errors**: there's no risk of the right chunk being left out.
- **Complete context**: the model sees the entire document, including what comes before and after each passage.
- **Less infrastructure**: no embeddings, no index, no reindexing when something changes.

Costs to consider: each call sends more tokens (higher cost and latency). Features like **context caching**, offered by several providers, reduce this cost when the same content repeats across calls.

## 2. Routing by descriptions: a middle ground

When the base is a set of **well-defined units** — lessons in a course, articles of a policy, chapters of a manual — there's an elegant alternative:

1. Generate (only once, with a language model) a **short description** of each unit: what it covers, which terms and concepts it includes.
2. At question time, send the model the **catalog of descriptions** and ask it to choose the relevant units.
3. Send the **complete units** chosen as context for answering.

This takes advantage of the content's **natural structure**: the units are already coherent "chunks," written by humans. The choice is made by a model that understands the question, and not just by vector proximity. And the process is easy to debug: you can see exactly which units were chosen and why. The limitation is the size of the catalog: it also needs to fit in the context.

## 3. The data is structured

Questions like "how many students completed the SQL course in March?" are **aggregation** questions over tabular data. Vector search retrieves passages similar to the question; it doesn't **sum, count, or filter** precisely. For that, the right tool is a SQL query — possibly generated by the model and executed in a controlled way, with read-only permissions.

## 4. The question requires the entire document

"Summarize this contract" or "list all the penalty clauses" need **full coverage**, not the top-5 most similar passages. RAG retrieves fragments; for summarization or full-sweep tasks, send the entire document (or process it in parts and combine the results).

## 5. Exact search does the job

If users search for codes, order numbers, or exact names, a keyword search or a database filter is more precise, cheaper, and more predictable than embeddings.

## Decision checklist

Ask, in this order:

1. **Does the relevant content fit in the context?** → Send everything.
2. **Does the content have natural units and a catalog that fits in the context?** → Routing by descriptions.
3. **Is the question about numbers or filters on tabular data?** → SQL.
4. **Does the task require full coverage of the document?** → The entire document or processing in parts.
5. **Is the base large, heterogeneous, and frequently changing, and are the questions specific?** → Now, yes, RAG.

## RAG remains valuable

For thousands of documents, bases that keep growing, or when the cost of sending everything with every question is prohibitive, RAG is the right choice. The point isn't to avoid RAG, but to **choose the simplest solution that solves the problem** — and measure to confirm.

## Summary

- If the content fits in the context, sending everything eliminates retrieval errors.
- Routing by descriptions takes advantage of the natural structure of content organized into units.
- Structured data calls for SQL; full-coverage tasks call for the entire document.
- Use RAG when the base is too large and the questions are specific.`,
        },
      ],
    },
  ],
};

export default course;
