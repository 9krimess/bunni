/* ===== Bunni languages =====
 * English is the default. To add a language, copy the "en" block, translate the
 * values, and add it to LANGS. Elements use data-i18n="key" (text) or
 * data-i18n-ph="key" (placeholder).
 */
(function () {
  "use strict";

  var LANGS = [
    { id: "en", name: "English",   native: "English" },
    { id: "es", name: "Spanish",   native: "Español" },
    { id: "fr", name: "French",    native: "Français" },
    { id: "de", name: "German",    native: "Deutsch" },
    { id: "pt", name: "Portuguese", native: "Português" },
    { id: "it", name: "Italian",   native: "Italiano" }
  ];

  var S = {
    en: {
      ob_hello: "Let's set you up.", ob_hello_sub: "A few quick choices and you're in.",
      ob_theme: "Pick a theme", ob_theme_sub: "Change it any time in Settings.",
      dark: "Dark", light: "Light", accent: "Accent", custom: "Custom",
      ob_account: "Set up an account", ob_account_sub: "Accounts keep your scores and chat on every device.",
      login: "Log in", signup: "Sign up", guest: "Continue as guest", later: "Do it later",
      username: "@username", display_name: "Display name", email_opt: "Email (optional)", password: "Password",
      ob_lang: "Pick a language", ob_lang_sub: "English is the default.",
      ob_discord: "Join the Bunni Discord", ob_discord_sub: "News, requests and the community.",
      next: "Next", back: "Back", skip: "Skip", finish: "Finish",
      add: "Add", search_ph: "Search the web or type a URL",
      entertainment: "Entertainment", browser: "Browser", about: "About", discord: "Discord",
      youtube: "YouTube", games: "Games", music: "Music", chat: "Chat", settings: "Settings", vice: "viCe", ai: "AI",
      sources: "Sources", open_new_tab: "Open in new tab", home: "Home",
      add_shortcut: "Add a shortcut", name: "Name", url: "Address", cancel: "Cancel", save: "Save",
      bunni_apps: "Bunni apps", website: "Website", remove: "Remove",
      signed_in_as: "Signed in as", guest_mode: "Guest", sign_out: "Sign out", set_up_account: "Set up account",
      redo_onboarding: "Run setup again", language: "Language", theme: "Theme", account: "Account",
      new_tab: "New tab", builtin_games: "Bunni games", leaderboard: "Leaderboard"
    },
    es: {
      ob_hello: "Vamos a configurarlo.", ob_hello_sub: "Unas pocas opciones y listo.",
      ob_theme: "Elige un tema", ob_theme_sub: "Puedes cambiarlo cuando quieras en Ajustes.",
      dark: "Oscuro", light: "Claro", accent: "Color", custom: "Personalizado",
      ob_account: "Crea una cuenta", ob_account_sub: "Tu cuenta guarda puntuaciones y chat en todos tus dispositivos.",
      login: "Iniciar sesión", signup: "Registrarse", guest: "Seguir como invitado", later: "Más tarde",
      username: "@usuario", display_name: "Nombre visible", email_opt: "Correo (opcional)", password: "Contraseña",
      ob_lang: "Elige un idioma", ob_lang_sub: "El inglés es el predeterminado.",
      ob_discord: "Únete al Discord de Bunni", ob_discord_sub: "Novedades, peticiones y la comunidad.",
      next: "Siguiente", back: "Atrás", skip: "Omitir", finish: "Terminar",
      add: "Añadir", search_ph: "Busca con DuckDuckGo o escribe una URL",
      entertainment: "Entretenimiento", browser: "Navegador", about: "Acerca de", discord: "Discord",
      youtube: "YouTube", games: "Juegos", music: "Música", chat: "Chat", settings: "Ajustes",
      sources: "Fuentes", open_new_tab: "Abrir en pestaña nueva", home: "Inicio",
      add_shortcut: "Añadir acceso directo", name: "Nombre", url: "Dirección", cancel: "Cancelar", save: "Guardar",
      bunni_apps: "Apps de Bunni", website: "Sitio web", remove: "Quitar",
      signed_in_as: "Sesión iniciada como", guest_mode: "Invitado", sign_out: "Cerrar sesión", set_up_account: "Crear cuenta",
      redo_onboarding: "Repetir configuración", language: "Idioma", theme: "Tema", account: "Cuenta",
      new_tab: "Pestaña nueva", builtin_games: "Juegos de Bunni", leaderboard: "Clasificación"
    },
    fr: {
      ob_hello: "On vous installe.", ob_hello_sub: "Quelques choix rapides et c'est parti.",
      ob_theme: "Choisissez un thème", ob_theme_sub: "Modifiable à tout moment dans Réglages.",
      dark: "Sombre", light: "Clair", accent: "Couleur", custom: "Personnalisé",
      ob_account: "Créer un compte", ob_account_sub: "Votre compte garde vos scores et le chat sur tous vos appareils.",
      login: "Se connecter", signup: "S'inscrire", guest: "Continuer en invité", later: "Plus tard",
      username: "@pseudo", display_name: "Nom affiché", email_opt: "E-mail (facultatif)", password: "Mot de passe",
      ob_lang: "Choisissez une langue", ob_lang_sub: "L'anglais est la langue par défaut.",
      ob_discord: "Rejoindre le Discord Bunni", ob_discord_sub: "Actus, demandes et communauté.",
      next: "Suivant", back: "Retour", skip: "Passer", finish: "Terminer",
      add: "Ajouter", search_ph: "Rechercher avec DuckDuckGo ou saisir une URL",
      entertainment: "Divertissement", browser: "Navigateur", about: "À propos", discord: "Discord",
      youtube: "YouTube", games: "Jeux", music: "Musique", chat: "Chat", settings: "Réglages",
      sources: "Sources", open_new_tab: "Ouvrir dans un nouvel onglet", home: "Accueil",
      add_shortcut: "Ajouter un raccourci", name: "Nom", url: "Adresse", cancel: "Annuler", save: "Enregistrer",
      bunni_apps: "Apps Bunni", website: "Site web", remove: "Retirer",
      signed_in_as: "Connecté en tant que", guest_mode: "Invité", sign_out: "Se déconnecter", set_up_account: "Créer un compte",
      redo_onboarding: "Refaire la configuration", language: "Langue", theme: "Thème", account: "Compte",
      new_tab: "Nouvel onglet", builtin_games: "Jeux Bunni", leaderboard: "Classement"
    },
    de: {
      ob_hello: "Lass uns loslegen.", ob_hello_sub: "Ein paar schnelle Entscheidungen, dann bist du drin.",
      ob_theme: "Wähle ein Design", ob_theme_sub: "Jederzeit in den Einstellungen änderbar.",
      dark: "Dunkel", light: "Hell", accent: "Akzent", custom: "Eigene",
      ob_account: "Konto einrichten", ob_account_sub: "Mit Konto bleiben Punkte und Chat auf allen Geräten.",
      login: "Anmelden", signup: "Registrieren", guest: "Als Gast fortfahren", later: "Später",
      username: "@benutzername", display_name: "Anzeigename", email_opt: "E-Mail (optional)", password: "Passwort",
      ob_lang: "Wähle eine Sprache", ob_lang_sub: "Englisch ist voreingestellt.",
      ob_discord: "Tritt dem Bunni-Discord bei", ob_discord_sub: "News, Wünsche und die Community.",
      next: "Weiter", back: "Zurück", skip: "Überspringen", finish: "Fertig",
      add: "Hinzufügen", search_ph: "Mit DuckDuckGo suchen oder URL eingeben",
      entertainment: "Unterhaltung", browser: "Browser", about: "Über", discord: "Discord",
      youtube: "YouTube", games: "Spiele", music: "Musik", chat: "Chat", settings: "Einstellungen",
      sources: "Quellen", open_new_tab: "In neuem Tab öffnen", home: "Start",
      add_shortcut: "Verknüpfung hinzufügen", name: "Name", url: "Adresse", cancel: "Abbrechen", save: "Speichern",
      bunni_apps: "Bunni-Apps", website: "Webseite", remove: "Entfernen",
      signed_in_as: "Angemeldet als", guest_mode: "Gast", sign_out: "Abmelden", set_up_account: "Konto einrichten",
      redo_onboarding: "Einrichtung wiederholen", language: "Sprache", theme: "Design", account: "Konto",
      new_tab: "Neuer Tab", builtin_games: "Bunni-Spiele", leaderboard: "Bestenliste"
    },
    pt: {
      ob_hello: "Vamos configurar tudo.", ob_hello_sub: "Algumas escolhas rápidas e pronto.",
      ob_theme: "Escolha um tema", ob_theme_sub: "Pode mudar quando quiser em Definições.",
      dark: "Escuro", light: "Claro", accent: "Cor", custom: "Personalizada",
      ob_account: "Crie uma conta", ob_account_sub: "A conta guarda pontuações e chat em todos os dispositivos.",
      login: "Entrar", signup: "Registar", guest: "Continuar como convidado", later: "Mais tarde",
      username: "@utilizador", display_name: "Nome visível", email_opt: "E-mail (opcional)", password: "Palavra-passe",
      ob_lang: "Escolha um idioma", ob_lang_sub: "O inglês é o padrão.",
      ob_discord: "Entre no Discord do Bunni", ob_discord_sub: "Novidades, pedidos e a comunidade.",
      next: "Seguinte", back: "Voltar", skip: "Saltar", finish: "Concluir",
      add: "Adicionar", search_ph: "Pesquise com DuckDuckGo ou escreva um URL",
      entertainment: "Entretenimento", browser: "Navegador", about: "Sobre", discord: "Discord",
      youtube: "YouTube", games: "Jogos", music: "Música", chat: "Chat", settings: "Definições",
      sources: "Fontes", open_new_tab: "Abrir num novo separador", home: "Início",
      add_shortcut: "Adicionar atalho", name: "Nome", url: "Endereço", cancel: "Cancelar", save: "Guardar",
      bunni_apps: "Apps Bunni", website: "Site", remove: "Remover",
      signed_in_as: "Sessão iniciada como", guest_mode: "Convidado", sign_out: "Sair", set_up_account: "Criar conta",
      redo_onboarding: "Repetir configuração", language: "Idioma", theme: "Tema", account: "Conta",
      new_tab: "Novo separador", builtin_games: "Jogos Bunni", leaderboard: "Classificação"
    },
    it: {
      ob_hello: "Iniziamo la configurazione.", ob_hello_sub: "Poche scelte veloci e ci sei.",
      ob_theme: "Scegli un tema", ob_theme_sub: "Puoi cambiarlo quando vuoi in Impostazioni.",
      dark: "Scuro", light: "Chiaro", accent: "Colore", custom: "Personalizzato",
      ob_account: "Crea un account", ob_account_sub: "L'account salva punteggi e chat su tutti i dispositivi.",
      login: "Accedi", signup: "Registrati", guest: "Continua come ospite", later: "Più tardi",
      username: "@nomeutente", display_name: "Nome visualizzato", email_opt: "Email (facoltativa)", password: "Password",
      ob_lang: "Scegli una lingua", ob_lang_sub: "L'inglese è predefinito.",
      ob_discord: "Entra nel Discord di Bunni", ob_discord_sub: "Novità, richieste e la community.",
      next: "Avanti", back: "Indietro", skip: "Salta", finish: "Fine",
      add: "Aggiungi", search_ph: "Cerca con DuckDuckGo o scrivi un URL",
      entertainment: "Intrattenimento", browser: "Browser", about: "Info", discord: "Discord",
      youtube: "YouTube", games: "Giochi", music: "Musica", chat: "Chat", settings: "Impostazioni",
      sources: "Fonti", open_new_tab: "Apri in una nuova scheda", home: "Home",
      add_shortcut: "Aggiungi scorciatoia", name: "Nome", url: "Indirizzo", cancel: "Annulla", save: "Salva",
      bunni_apps: "App Bunni", website: "Sito web", remove: "Rimuovi",
      signed_in_as: "Accesso come", guest_mode: "Ospite", sign_out: "Esci", set_up_account: "Crea account",
      redo_onboarding: "Ripeti configurazione", language: "Lingua", theme: "Tema", account: "Account",
      new_tab: "Nuova scheda", builtin_games: "Giochi Bunni", leaderboard: "Classifica"
    }
  };

  var KEY = "bunni-lang";
  var current = "en";
  try { current = localStorage.getItem(KEY) || "en"; } catch (e) {}
  if (!S[current]) current = "en";

  function t(key) { return (S[current] && S[current][key]) || S.en[key] || key; }

  function apply(rootEl) {
    var r = rootEl || document;
    document.documentElement.lang = current;
    Array.prototype.forEach.call(r.querySelectorAll("[data-i18n]"), function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    Array.prototype.forEach.call(r.querySelectorAll("[data-i18n-ph]"), function (el) {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph")));
    });
    document.dispatchEvent(new CustomEvent("bunni-lang"));
  }

  function set(id) {
    if (!S[id]) return;
    current = id;
    try { localStorage.setItem(KEY, id); } catch (e) {}
    apply();
  }

  window.BunniI18n = { LANGS: LANGS, t: t, apply: apply, set: set, get: function () { return current; } };
})();
