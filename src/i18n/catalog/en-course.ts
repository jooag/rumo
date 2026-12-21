/** Course page, lesson player, syllabus, course cards/filters, certificates. Owned by the course/tutor area. */
const en: Record<string, string> = {
  // Levels and lesson types (src/components/course/labels.ts)
  Leitura: "Reading",

  // Counts (plural(n, t("aula"), t("aulas")))
  aula: "lesson",
  aulas: "lessons",
  módulo: "module",
  módulos: "modules",
  vídeo: "video",
  vídeos: "videos",
  leitura: "reading",
  leituras: "readings",
  "{done} de {total} aula concluída": "{done} of {total} lesson completed",
  "{done} de {total} aulas concluídas": "{done} of {total} lessons completed",

  // Course card, journey, filters
  "Curso {n}": "Course {n}",
  Concluído: "Completed",
  "Em andamento": "In progress",
  "Não iniciado": "Not started",
  "Não matriculado": "Not enrolled",
  "Ver curso": "View course",
  "Etapa {n}": "Step {n}",
  "Próximo passo": "Next step",
  "Matrícula gratuita": "Free enrollment",
  "Buscar cursos por título ou assunto…": "Search courses by title or topic…",
  "Buscar cursos": "Search courses",
  "Filtrar por nível": "Filter by level",
  Limpar: "Clear",

  // Enroll button
  "Não foi possível concluir a matrícula.": "Couldn't complete the enrollment.",
  "Matrícula feita! Bons estudos.": "You're enrolled! Happy learning.",
  "Sem conexão. Tente novamente.": "No connection. Please try again.",
  "Matriculando…": "Enrolling…",
  "Matricular-se gratuitamente": "Enroll for free",

  // Syllabus
  Concluída: "Completed",
  "(em andamento)": "(in progress)",
  "Módulo {n}": "Module {n}",

  // Course page
  "Revisar curso": "Review course",
  "Continuar de onde parei": "Pick up where I left off",
  "Começar curso": "Start course",
  "Rascunho (visível só para admins)": "Draft (visible to admins only)",
  "Ver certificado": "View certificate",
  "Progresso no curso": "Course progress",
  "Curso concluído!": "Course completed!",
  "Você está indo bem": "You're doing great",
  "Pronto para começar": "Ready to start",
  "em {date}": "on {date}",
  "Sobre o curso": "About the course",
  "Conteúdo do curso": "Course content",
  "Matricule-se para liberar as aulas e o tutor de IA deste curso.":
    "Enroll to unlock this course's lessons and AI tutor.",
  "Matriculado em {date}": "Enrolled on {date}",
  "Você está vendo este curso como administrador.": "You're viewing this course as an administrator.",
  "Você ainda não está matriculado. A matrícula é gratuita e libera todas as aulas.":
    "You're not enrolled yet. Enrollment is free and unlocks every lesson.",
  "Neste curso": "In this course",
  Vídeos: "Videos",
  Leituras: "Readings",

  // Lesson page and player
  "Carregando aula…": "Loading lesson…",
  "Nesta aula": "In this lesson",
  Transcrição: "Transcript",
  "Conteúdo da aula": "Lesson content",
  "Transcrição e notas": "Transcript and notes",
  "Você já concluiu esta aula": "You've already completed this lesson",
  "Terminou a aula?": "Finished the lesson?",
  "Você está vendo esta aula como administrador; o progresso não é registrado.":
    "You're viewing this lesson as an administrator; progress isn't recorded.",
  "Aula disponível para alunos matriculados": "Lesson available to enrolled students",
  "Matricule-se no curso para assistir às aulas, registrar seu progresso e usar o tutor de IA.":
    "Enroll in the course to watch the lessons, track your progress and use the AI tutor.",
  "Ver curso e matricular-se": "View course and enroll",
  "Navegação entre aulas": "Lesson navigation",
  "Aula anterior": "Previous lesson",
  "Próxima aula": "Next lesson",
  "Fim do curso": "End of course",
  "Voltar para a visão geral": "Back to the overview",
  "Vídeo: {title}": "Video: {title}",
  "Vídeo em breve": "Video coming soon",
  "Enquanto a gravação não fica pronta, a transcrição completa desta aula ({min} min) está logo abaixo.":
    "Until the recording is ready, the full transcript of this lesson ({min} min) is right below.",
  "Ler transcrição": "Read transcript",

  // Complete button
  "Não foi possível salvar seu progresso.": "Couldn't save your progress.",
  "Parabéns, você concluiu o curso! 🎉": "Congratulations, you completed the course! 🎉",
  "Seu certificado já está disponível.": "Your certificate is ready.",
  "Aula concluída!": "Lesson completed!",
  "{percent}% do curso concluído.": "{percent}% of the course completed.",
  "Aula concluída": "Lesson completed",
  "Ir para a próxima →": "Go to the next one →",
  "Marcar como concluída": "Mark as completed",
  "Você completou todas as aulas deste curso.": "You completed every lesson in this course.",

  // Certificates
  "Suas conquistas": "Your achievements",
  "Cada curso concluído emite um certificado com código de verificação — abra para imprimir ou compartilhar.":
    "Every completed course issues a certificate with a verification code — open it to print or share.",
  "Nenhum certificado ainda": "No certificates yet",
  "Conclua todas as aulas de um curso e seu certificado aparece aqui, pronto para imprimir.":
    "Complete every lesson of a course and your certificate shows up here, ready to print.",
  "{n} certificado emitido": "{n} certificate issued",
  "{n} certificados emitidos": "{n} certificates issued",
  "Emitido em": "Issued on",
  "Código de verificação": "Verification code",
  "Ver e imprimir": "View and print",
  Certificado: "Certificate",
  "Certificado {code}": "Certificate {code}",
  "← Meus certificados": "← My certificates",
  "Certificado de conclusão": "Certificate of completion",
  "Certificamos que": "This certifies that",
  "concluiu com êxito o curso": "has successfully completed the course",
  Emissão: "Issued",
  "Carga horária": "Course load",
  "{n} aula concluída · Emitido em {date}": "{n} lesson completed · Issued on {date}",
  "{n} aulas concluídas · Emitido em {date}": "{n} lessons completed · Issued on {date}",
  "Dica: no diálogo de impressão, ative “gráficos de fundo” para manter as cores da trilha.":
    "Tip: in the print dialog, turn on “background graphics” to keep the track colors.",
};

export default en;
