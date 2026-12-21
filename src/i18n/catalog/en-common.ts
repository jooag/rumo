/** Generic UI strings shared app-wide (navigation, buttons, states). Owned by the layout/student area. */
const en: Record<string, string> = {
  // Generic actions and states
  Salvar: "Save",
  Cancelar: "Cancel",
  Voltar: "Back",
  Fechar: "Close",
  Continuar: "Continue",
  Começar: "Start",
  Revisar: "Review",
  "Ver todas": "See all",
  "Tentar novamente": "Try again",
  "Carregando…": "Loading…",
  Resultados: "Results",
  Progresso: "Progress",
  selecionado: "selected",
  Imprimir: "Print",
  Sair: "Sign out",
  "Saindo…": "Signing out…",

  // Navigation (shell nav items are pt constants translated at render)
  Início: "Home",
  Trilhas: "Tracks",
  Trilha: "Track",
  Cursos: "Courses",
  Aulas: "Lessons",
  Certificados: "Certificates",
  Perfil: "Profile",
  Dashboard: "Dashboard",
  Alunos: "Students",
  Gestão: "Management",
  "Navegação principal": "Main navigation",
  "Navegação do administrador": "Admin navigation",
  "Pular para o conteúdo": "Skip to content",
  "Rumo — página inicial": "Rumo — home",
  "Menu da conta de {name}": "Account menu for {name}",
  "Ir para o início": "Go to home",
  "Voltar ao início": "Back to home",

  // Theme and language
  Tema: "Theme",
  Claro: "Light",
  Escuro: "Dark",
  Sistema: "System",
  "Tema da interface": "Interface theme",
  "Alternar tema claro/escuro": "Toggle light/dark theme",
  Idioma: "Language",

  // Common fields
  Nome: "Name",
  "E-mail": "Email",
  Senha: "Password",
  "Ocultar senha": "Hide password",
  "Mostrar senha": "Show password",

  // Counts and durations
  "{n} curso": "{n} course",
  "{n} cursos": "{n} courses",
  "{n} aula": "{n} lesson",
  "{n} aulas": "{n} lessons",
  Duração: "Duration",
  "Progresso na trilha {name}": "Progress in the {name} track",
  "Trilha {name}": "{name} track",

  // Track taglines (src/components/layout/tracks.ts, translated at render)
  "Comece leve e ganhe ritmo": "Start light and build momentum",
  "Profundidade e concentração": "Depth and concentration",
  "Excelência e conquista": "Excellence and achievement",

  // Errors and 404
  "Algo deu errado": "Something went wrong",
  "Tivemos um problema ao carregar esta página. Tente novamente — se persistir, volte ao início.":
    "We had trouble loading this page. Try again — if it keeps happening, go back to home.",
  "Página não encontrada": "Page not found",
  "Esta trilha não existe": "This track doesn't exist",
  "A página que você procura foi movida ou nunca existiu. Que tal voltar ao início?":
    "The page you're looking for has moved or never existed. How about going back to home?",
};

export default en;
