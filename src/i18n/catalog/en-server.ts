/**
 * Error/validation messages the server sends as `{ error: { code, message } }` (pt-BR source text).
 * Clients display them as t(message). Messages that also appear as literal t() calls in client code
 * (e.g. "O título precisa ter pelo menos 3 caracteres.") live in that area's file instead.
 */
const en: Record<string, string> = {
  // src/server/auth/guards.ts
  "Autenticação necessária.": "Authentication required.",
  "Acesso negado.": "Access denied.",
  "Dados inválidos.": "Invalid data.",
  "Erro interno.": "Internal error.",

  // src/server/auth/auth.ts (rate limit on sign-in/sign-up)
  "Muitas tentativas. Tente novamente em instantes.": "Too many attempts. Please try again in a moment.",

  // src/components/admin/api.ts (client-side fallbacks)
  "Sua sessão expirou. Entre novamente.": "Your session has expired. Please sign in again.",
  "Não foi possível concluir a ação. Tente novamente.": "Couldn't complete the action. Please try again.",

  // src/app/api/v1/admin/_lib/respond.ts, src/server/services/catalog.ts
  "Identificador inválido.": "Invalid identifier.",
  "Corpo da requisição precisa ser JSON válido.": "The request body must be valid JSON.",
  "Busca muito longa.": "Search is too long.",
  "Slug inválido.": "Invalid slug.",

  // Not found (routes and services)
  "Curso não encontrado.": "Course not found.",
  "Aula não encontrada.": "Lesson not found.",
  "Trilha não encontrada.": "Track not found.",
  // AdminError notFound(what) in src/server/services/admin-courses.ts
  "Curso não encontrado(a).": "Course not found.",
  "Módulo não encontrado(a).": "Module not found.",
  "Aula não encontrado(a).": "Lesson not found.",

  // src/server/services/progress.ts
  "Matricule-se no curso para acessar esta aula.": "Enroll in the course to access this lesson.",
  "Matricule-se no curso para registrar progresso.": "Enroll in the course to track your progress.",

  // src/server/services/admin-courses.ts
  "Trilha inexistente.": "Track doesn't exist.",
  "Adicione pelo menos uma aula antes de publicar.": "Add at least one lesson before publishing.",
  "Confirme a exclusão enviando ?confirm=<slug do curso>.": "Confirm the deletion by sending ?confirm=<course slug>.",
  "Aulas em vídeo precisam de um link do YouTube.": "Video lessons need a YouTube link.",
  "O módulo de destino precisa ser do mesmo curso.": "The target module must belong to the same course.",
  "A ordenação precisa conter todos os módulos e aulas do curso, uma vez cada.":
    "The ordering must include every module and lesson of the course, once each.",
  // Guest demo restrictions
  "Na demonstração, só é possível editar cursos criados por você.": "In the demo, you can only edit courses you created.",
  "Na demonstração, publicar cursos está desabilitado.": "Publishing courses is disabled in the demo.",

  // src/lib/admin-schemas.ts (zod messages; the title-length one is in en-admin.ts)
  "Informe o título.": "Enter a title.",
  "O título pode ter no máximo 160 caracteres.": "The title can be at most 160 characters long.",
  "Cada pergunta precisa ter pelo menos 5 caracteres.": "Each question must be at least 5 characters long.",
  "Pergunta muito longa (máx. 200).": "Question is too long (max. 200).",
  "No máximo 5 perguntas sugeridas.": "At most 5 suggested questions.",
  "Escolha uma trilha válida.": "Choose a valid track.",
  "Escolha um nível válido.": "Choose a valid level.",
  "O resumo pode ter no máximo 300 caracteres.": "The summary can be at most 300 characters long.",
  "Descrição muito longa.": "Description is too long.",
  "Status inválido.": "Invalid status.",
  "Nada para atualizar.": "Nothing to update.",
  "Curso inválido.": "Invalid course.",
  "Posição inválida.": "Invalid position.",
  "Tipo de aula inválido.": "Invalid lesson type.",
  "Conteúdo muito longo.": "Content is too long.",
  "Duração inválida.": "Invalid duration.",
  "A duração mínima é 1 minuto.": "The minimum duration is 1 minute.",
  "A duração máxima é 600 minutos.": "The maximum duration is 600 minutes.",
  "Módulo inválido.": "Invalid module.",
};

export default en;
