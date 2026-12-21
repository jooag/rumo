/** AI tutor: panel/chat UI and tutor API messages (src/server/ai, /api/v1/tutor). Owned by the course/tutor area. */
const en: Record<string, string> = {
  // Fixed refusals (src/server/ai/prompts.ts)
  "Não encontrei isso no conteúdo deste curso, então não sei responder.":
    "I couldn't find this in this course's content, so I don't know the answer.",
  "Não encontrei isso no conteúdo dos seus cursos, então não sei responder.":
    "I couldn't find this in your courses' content, so I don't know the answer.",

  // Tutor API errors (src/server/ai/tutor.ts, src/app/api/v1/tutor/_lib/handlers.ts)
  "O tutor está ocupado, tente em instantes.": "The tutor is busy, try again in a moment.",
  "Resposta interrompida.": "Answer stopped.",
  "Não consegui responder agora. Tente novamente em instantes.": "I couldn't answer right now. Try again in a moment.",
  "O tutor atingiu o limite de perguntas de hoje. Volte amanhã — o conteúdo das aulas continua disponível.":
    "The tutor has reached today's question limit. Come back tomorrow — the lessons are still available.",
  "O tutor está indisponível no momento. Tente novamente mais tarde.": "The tutor is unavailable right now. Try again later.",
  "Matricule-se em um curso para conversar com o tutor.": "Enroll in a course to chat with the tutor.",
  "Inscreva-se no curso para conversar com o tutor.": "Enroll in the course to chat with the tutor.",
  "Escreva uma pergunta.": "Write a question.",
  "A pergunta pode ter no máximo {max} caracteres.": "Questions can be at most {max} characters.",
  "Você atingiu o limite de {limit} perguntas por hora. Tente de novo em {minutes} min.":
    "You've reached the limit of {limit} questions per hour. Try again in {minutes} min.",
  "Você usou as {n} perguntas desta demonstração. O resto da plataforma continua liberado para explorar.":
    "You've used the {n} questions in this demo. The rest of the platform is still open to explore.",
  "Não consegui salvar a conversa. Tente novamente.": "I couldn't save the conversation. Please try again.",
  "Não consegui responder agora.": "I couldn't answer right now.",

  // Client (src/components/tutor)
  "Não consegui falar com o tutor agora. Verifique sua conexão e tente de novo.":
    "I couldn't reach the tutor right now. Check your connection and try again.",
  "Disponível novamente em cerca de {retry}.": "Available again in about {retry}.",
  "Fechar aviso": "Dismiss",
  "Olá! Sou o tutor dos seus cursos.": "Hi! I'm the tutor for your courses.",
  "Olá! Sou o tutor deste curso.": "Hi! I'm this course's tutor.",
  "Pergunte sobre": "Ask about",
  "qualquer curso em que você está matriculado": "any course you're enrolled in",
  "Eu encontro as aulas certas, respondo só com o que está nelas e mostro de qual aula e curso veio cada resposta.":
    "I find the right lessons, answer only with what's in them and show which lesson and course each answer came from.",
  "Pergunte qualquer coisa sobre": "Ask anything about",
  "Eu respondo só com o que está nas aulas e mostro de qual aula veio cada resposta.":
    "I answer only with what's in the lessons and show which lesson each answer came from.",
  "Sugestões para começar": "Suggestions to get started",
  "Carregando conversa": "Loading conversation",
  "Tutor dos seus cursos": "Your courses' tutor",
  "Tutor do curso": "Course tutor",
  "Sua pergunta": "Your question",
  "Pergunte sobre as aulas…": "Ask about the lessons…",
  "Parar resposta": "Stop answer",
  "Enviar pergunta": "Send question",
  "Responde só com o conteúdo das aulas": "Answers only from the lesson content",
  "Enter envia · Shift+Enter quebra linha": "Enter sends · Shift+Enter adds a line",
  "O tutor está lendo as aulas": "The tutor is reading the lessons",
  "Eu só respondo com base nas aulas dos cursos em que você está matriculado. Tente reformular a pergunta ou perguntar sobre um tema das aulas.":
    "I only answer based on the lessons of the courses you're enrolled in. Try rephrasing the question or asking about a lesson topic.",
  "Eu só respondo com base nas aulas deste curso. Tente reformular a pergunta ou perguntar sobre um tema das aulas.":
    "I only answer based on this course's lessons. Try rephrasing the question or asking about a lesson topic.",
  "Lendo as aulas…": "Reading the lessons…",
  "Conferindo as fontes nas aulas…": "Checking the sources in the lessons…",
  Fontes: "Sources",
  "Aula: {title}": "Lesson: {title}",
  "· atual": "· current",
  "Ver trechos citados": "Show quoted excerpts",
  "Ocultar trechos": "Hide excerpts",
  "Tire dúvidas sobre qualquer curso em que você está matriculado. As respostas vêm só das aulas, com a fonte citada.":
    "Ask questions about any course you're enrolled in. Answers come only from the lessons, with the source cited.",
  "Tire dúvidas sobre “{course}”. As respostas vêm só das aulas, com a fonte citada.":
    "Ask questions about “{course}”. Answers come only from the lessons, with the source cited.",
  "Pergunte sobre seus cursos": "Ask about your courses",
  "Pergunte ao tutor": "Ask the tutor",
};

export default en;
