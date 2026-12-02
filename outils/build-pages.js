// Génère les pages d'information du site (docs/*.html) avec le même en-tête et le même pied de page.
// Usage : node outils/build-pages.js (l'accueil docs/index.html se modifie à la main). Puis node outils/build-pages.js génère aussi docs/sitemap.xml.
// Les champs à compléter sont en <span class="ph">[...]</span>.
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'docs');
const P = s => `<span class="ph">[${s}]</span>`;
const NAME = 'Youen DECOU', MAIL = 'youen.decou@icloud.com', M = `<a href="mailto:${MAIL}">${MAIL}</a>`;
const SITE = 'https://devyouen.github.io/streampack-kaelyx/docs/';
const DL = 'https://github.com/DevYouen/streampack-kaelyx/releases/latest/download/Streampack-Kaelyx-Setup.exe';
const REL = 'https://github.com/DevYouen/streampack-kaelyx/releases';
const REPO = 'https://github.com/DevYouen/streampack-kaelyx';
const DOC = 'documentation.html';
const ICON_DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 20h16"/></svg>';

const header = cur => `<a class="skip" href="#contenu">Aller au contenu</a>
<header class="top">
  <div class="wrap">
    <a class="brand" href="./"><img src="img/logo.svg" alt="" width="46" height="32"><div><b>Kaelyx</b><small>Streampack</small></div></a>
    <nav aria-label="Navigation principale">
      <a href="./#fonctions">Fonctions</a>
      <a href="./#overlays">Overlays</a>
      <a href="securite.html"${cur === 'securite' ? ' aria-current="page"' : ''}>Installation</a>
      <a href="documentation.html"${cur === 'doc' ? ' aria-current="page"' : ''}>Documentation</a>
      <a href="./#faq">FAQ</a>
      <a href="support.html"${cur === 'support' ? ' aria-current="page"' : ''}>Support</a>
    </nav>
    <a class="btn" href="securite.html#telecharger">${ICON_DL}<span>Télécharger</span></a>
  </div>
</header>`;

const footer = `<footer class="foot">
  <div class="wrap">
    <div class="cols">
      <div class="about">
        <a class="brand" href="./"><img src="img/logo.svg" alt="" width="46" height="32"><div><b>Kaelyx</b><small>Streampack</small></div></a>
        <p>Application Windows d’habillage de live pour Kaelyx Esport. Fonctionne avec OBS Studio et Streamlabs Desktop.</p>
      </div>
      <nav aria-label="Produit"><h2>Produit</h2><ul>
        <li><a href="./#fonctions">Fonctions</a></li>
        <li><a href="./#overlays">Overlays</a></li>
        <li><a href="securite.html">Installation & sécurité</a></li>
        <li><a href="changelog.html">Changelog</a></li>
        <li><a href="${DOC}">Documentation</a></li>
      </ul></nav>
      <nav aria-label="Aide"><h2>Aide</h2><ul>
        <li><a href="./#faq">FAQ</a></li>
        <li><a href="support.html">Support & contact</a></li>
        <li><a href="securite.html#vulnerabilites">Signaler une faille</a></li>
        <li><a href="${REPO}/issues">Signaler un bug (GitHub)</a></li>
      </ul></nav>
      <nav aria-label="Informations légales"><h2>Légal</h2><ul>
        <li><a href="mentions-legales.html">Mentions légales</a></li>
        <li><a href="confidentialite.html">Confidentialité</a></li>
        <li><a href="cookies.html">Cookies</a></li>
        <li><a href="cgu.html">Conditions d’utilisation</a></li>
        <li><a href="credits.html">Crédits & licences</a></li>
      </ul></nav>
    </div>
    <div class="legal-line">
      <span>© 2026 ${NAME} · Streampack Kaelyx pour Kaelyx Esport</span>
      <span>Projet indépendant, non affilié à Twitch, au OBS Project ni à Streamlabs.</span>
    </div>
  </div>
</footer>`;

const PAGES = [];
function page({ file, cur, title, desc, kicker, h1, intro, sections, extraHead = '', extraBody = '', updated = true }) {
  const toc = sections.map(s => `<li><a href="#${s.id}">${s.t}</a></li>`).join('');
  const body = sections.map(s => `<h2 id="${s.id}">${s.t}</h2>\n${s.h}`).join('\n');
  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — Streampack Kaelyx</title>
<meta name="description" content="${desc}">
<meta name="theme-color" content="#561C73">
<link rel="icon" href="icon.png">
<link rel="stylesheet" href="site.css">
<link rel="canonical" href="${SITE}${file}">
${extraHead}</head>
<body>
${header(cur)}
<main id="contenu">
  <div class="page-head"><div class="wrap">
    <div class="kicker">${kicker}</div>
    <h1>${h1}</h1>
    <p>${intro}</p>
  </div></div>
  <div class="wrap legal-grid">
    <nav class="toc" aria-label="Sommaire"><b>Sommaire</b><ol>${toc}</ol></nav>
    <article class="legal">
${body}
${updated ? `<p class="updated">Dernière mise à jour : 2 décembre 2026.</p>` : ''}
    </article>
  </div>
</main>
${footer}
${extraBody}</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, file), html);
  PAGES.push(file);
  console.log('ok', file);
}

/* ---------------------------------------------------------------- Mentions légales */
page({
  file: 'mentions-legales.html', title: 'Mentions légales', kicker: 'Informations légales', h1: 'Mentions légales',
  desc: 'Mentions légales du site Streampack Kaelyx : éditeur, hébergeur, propriété intellectuelle.',
  intro: 'Informations prévues par l’article 6 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique (LCEN).',
  sections: [
    { id: 'editeur', t: 'Éditeur du site', h: `
<p>Le site <b>devyouen.github.io/streampack-kaelyx</b> et l’application <b>Streampack Kaelyx</b> sont édités par :</p>
<ul>
  <li><b>Éditeur :</b> ${NAME}, particulier, à titre non professionnel, pour l’équipe Kaelyx Esport.</li>
  <li><b>Adresse :</b> coordonnées communiquées à l’hébergeur, conformément à l’article 6, III-2 de la LCEN.</li>
  <li><b>E-mail :</b> ${M}</li>
</ul>` },
    { id: 'publication', t: 'Responsable de la publication', h: `
<p>${NAME}, joignable à ${M}.</p>` },
    { id: 'hebergeur', t: 'Hébergement', h: `
<p>Le site est hébergé par <b>GitHub Pages</b>, service de :</p>
<p>GitHub, Inc.<br>88 Colin P. Kelly Jr. Street<br>San Francisco, CA 94107, États-Unis<br><a href="https://github.com/contact">github.com/contact</a></p>
<p>Les fichiers d’installation de l’application sont distribués via <a href="${REL}">GitHub Releases</a>, service du même hébergeur.</p>` },
    { id: 'contact', t: 'Contact', h: `
<p>Pour toute question sur le site ou l’application : ${M}. Pour un problème technique, voir la page <a href="support.html">Support</a>.</p>` },
    { id: 'propriete', t: 'Propriété intellectuelle', h: `
<p>Les textes, captures d’écran, animations et éléments graphiques de ce site sont la propriété de leurs auteurs respectifs.</p>
<ul>
  <li>Le nom <b>Kaelyx</b>, le logo Kaelyx et l’identité visuelle Kaelyx Esport appartiennent à l’équipe Kaelyx Esport. Les versions du logo utilisées ici ont été retouchées par ${NAME}, avec l’autorisation de l’équipe. Ils ne peuvent pas être réutilisés sans son accord.</li>
  <li>Le code de l’application est protégé par une licence propriétaire (tous droits réservés) : il peut être consulté sur GitHub mais pas réutilisé sans autorisation. Voir les <a href="cgu.html#licence">Conditions d’utilisation</a> et le fichier <a href="${REPO}/blob/main/LICENSE"><code>LICENSE</code></a>.</li>
  <li>Les composants tiers (polices, bibliothèques…) restent la propriété de leurs auteurs et sont utilisés selon leurs licences : voir <a href="credits.html">Crédits & licences</a>.</li>
  <li><b>Twitch</b>, <b>OBS Studio</b>, <b>Streamlabs</b>, <b>StreamElements</b>, <b>VDO.Ninja</b>, <b>Windows</b> et <b>GitHub</b> sont des marques de leurs titulaires respectifs. Elles sont citées uniquement pour indiquer la compatibilité de l’application. Streampack Kaelyx n’est ni affilié, ni approuvé, ni sponsorisé par ces sociétés ou projets.</li>
</ul>
<p>Les captures d’écran du site ont été réalisées avec des données de démonstration : les joueurs, équipes et scores qui y figurent sont fictifs.</p>` },
    { id: 'responsabilite', t: 'Responsabilité', h: `
<p>L’éditeur s’efforce de fournir des informations exactes et à jour, sans pouvoir garantir l’absence d’erreur ou d’omission. Le site peut être interrompu à tout moment, notamment pour maintenance ou en cas d’indisponibilité de l’hébergeur.</p>
<p>L’utilisation de l’application est encadrée par les <a href="cgu.html">Conditions d’utilisation</a>.</p>` },
    { id: 'liens', t: 'Liens externes', h: `
<p>Le site contient des liens vers des sites tiers (GitHub, Twitch, OBS Project, VDO.Ninja…). L’éditeur n’exerce aucun contrôle sur ces sites et n’est pas responsable de leur contenu ni de leurs pratiques en matière de données personnelles.</p>` },
    { id: 'donnees', t: 'Données personnelles', h: `
<p>Le site ne dépose aucun cookie et n’utilise aucun outil de mesure d’audience. Le détail figure dans la <a href="confidentialite.html">Politique de confidentialité</a> et sur la page <a href="cookies.html">Cookies</a>.</p>` },
    { id: 'droit', t: 'Droit applicable et litiges', h: `
<p>Les présentes mentions sont régies par le droit français. En cas de litige, une solution amiable sera recherchée en priorité en écrivant à ${M}. À défaut, les tribunaux français compétents pourront être saisis.</p>
` }
  ]
});

/* ---------------------------------------------------------------- Confidentialité */
page({
  file: 'confidentialite.html', title: 'Politique de confidentialité', kicker: 'Vos données', h1: 'Confidentialité',
  desc: 'Quelles données le site et l’application Streampack Kaelyx traitent, où elles sont stockées et quels sont vos droits (RGPD).',
  intro: 'En résumé : le site ne dépose aucun cookie et ne mesure pas l’audience. L’application fonctionne sur votre PC ; elle n’envoie aucune donnée à l’éditeur. Elle échange uniquement avec les services que vous choisissez d’utiliser (Twitch, VDO.Ninja, GitHub pour les mises à jour).',
  sections: [
    { id: 'responsable', t: 'Qui est responsable ?', h: `
<p><b>Pour le site :</b> l’éditeur, ${NAME}, ${M}, est responsable du traitement.</p>
<p><b>Pour l’application :</b> l’application est installée et utilisée sur votre ordinateur. L’éditeur ne reçoit, ne stocke et ne consulte aucune des données que vous y saisissez. Lorsque vous l’utilisez pour votre live (par exemple pour afficher les messages de votre chat), c’est vous, ou votre équipe, qui décidez de ces traitements et en êtes responsable vis-à-vis de vos spectateurs.</p>
<p>L’éditeur n’a pas désigné de délégué à la protection des données (DPO) : ce n’est pas obligatoire pour ce type de projet. Pour toute question : ${M}.</p>` },
    { id: 'site', t: 'Données traitées par le site', h: `
<p>Le site est un ensemble de pages statiques. Il ne propose ni compte, ni formulaire, ni lettre d’information.</p>
<div class="scroll"><table>
<thead><tr><th>Donnée</th><th>Par qui</th><th>Pourquoi</th><th>Durée</th></tr></thead>
<tbody>
<tr><td>Adresse IP, navigateur, page demandée (journaux techniques)</td><td>GitHub, hébergeur du site</td><td>Afficher le site, sécurité du service</td><td>Selon la <a href="https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement">déclaration de confidentialité de GitHub</a></td></tr>
<tr><td>Adresse IP (requête vers l’API publique GitHub, pour afficher la version, la taille et l’empreinte de l’installateur)</td><td>GitHub</td><td>Afficher les informations de la dernière version</td><td>Idem</td></tr>
<tr><td>Adresse IP au téléchargement de l’installateur</td><td>GitHub (Releases)</td><td>Fournir le fichier</td><td>Idem</td></tr>
</tbody></table></div>
<p>L’éditeur n’a pas accès à ces journaux et n’utilise aucun outil de statistiques. Les polices de caractères sont hébergées sur le site lui-même : aucune requête n’est envoyée à Google ou à un autre service de polices.</p>` },
    { id: 'app', t: 'Données traitées par l’application', h: `
<h3>Ce qui reste sur votre ordinateur</h3>
<p>Tout ce que vous saisissez dans l’application est enregistré <b>uniquement en local</b> :</p>
<ul>
  <li>dans <code>%APPDATA%\\Streampack Kaelyx\\data</code> : réglages et contenus du live (pseudos et rôles des joueurs, noms de chaînes Twitch, identifiants VDO.Ninja, noms des casters, réseaux sociaux affichés, scores, programme…), l’empreinte chiffrée (scrypt) du mot de passe de la console, et, si vous connectez Twitch, le jeton d’accès Twitch ;</li>
  <li>dans <code>Documents\\Streampack Kaelyx</code> : vos photos de joueurs, sons, transitions et, si vous activez l’option, les replays enregistrés (fichiers MP4).</li>
</ul>
<p>Ces fichiers restent sur votre PC jusqu’à ce que vous les supprimiez ; ils ne sont pas effacés à la désinstallation (voir <a href="securite.html#desinstaller">Désinstaller</a>).</p>
<p>La console d’administration n’est accessible que depuis votre ordinateur (adresse locale <code>127.0.0.1</code>), sauf si vous activez volontairement l’accès depuis votre réseau local. Elle est protégée par un mot de passe.</p>

<h3>Ce que l’application échange avec des services tiers</h3>
<div class="scroll"><table>
<thead><tr><th>Service</th><th>Quand</th><th>Données échangées</th></tr></thead>
<tbody>
<tr><td><b>Twitch</b> — chat</td><td>Si vous indiquez une chaîne</td><td>Connexion anonyme au chat public de la chaîne. L’application reçoit les messages publics (pseudo, couleur, badges, texte, émoticônes) et les annonces d’abonnement, de bits et de raid pour les afficher (chat, alertes, sondage). Ces messages sont gardés <b>en mémoire</b> le temps de la session, sans être enregistrés sur le disque.</td></tr>
<tr><td><b>Twitch</b> — compte (facultatif)</td><td>Si vous cliquez sur « Connecter Twitch »</td><td>Autorisation <code>moderator:read:followers</code> uniquement, pour afficher les nouveaux follows. L’application reçoit le pseudo des nouveaux followers. Le jeton est conservé en local et révoqué auprès de Twitch quand vous vous déconnectez.</td></tr>
<tr><td><b>Twitch</b> — lecteur vidéo</td><td>POV des joueurs diffusées depuis Twitch</td><td>Le lecteur officiel de Twitch est chargé dans l’application. Twitch reçoit votre adresse IP, peut déposer ses propres cookies dans l’application et afficher des publicités, selon sa <a href="https://www.twitch.tv/p/legal/privacy-notice/">politique de confidentialité</a>.</td></tr>
<tr><td><b>Twitch</b> — émoticônes</td><td>Affichage du chat</td><td>Les images des émoticônes sont chargées depuis les serveurs de Twitch.</td></tr>
<tr><td><b>VDO.Ninja</b></td><td>POV envoyées par VDO.Ninja</td><td>Vidéo et son transmis directement entre les joueurs et votre PC (WebRTC), avec mise en relation par les serveurs de VDO.Ninja.</td></tr>
<tr><td><b>GitHub</b></td><td>Au lancement puis toutes les 30 min</td><td>Vérification et téléchargement des mises à jour : GitHub reçoit votre adresse IP et la version installée.</td></tr>
<tr><td><b>OBS Studio / Streamlabs</b></td><td>Si vous les reliez</td><td>Communication locale sur votre PC (OBS WebSocket), sans passer par Internet.</td></tr>
</tbody></table></div>
<p><b>L’éditeur ne reçoit rien :</b> l’application ne contient ni statistiques d’usage, ni rapport de plantage automatique, ni publicité propre.</p>` },
    { id: 'twitch', t: 'Données Twitch de vos spectateurs', h: `
<p>Quand l’application affiche le chat, un message épinglé, un sondage ou une alerte, elle traite des données publiques de vos spectateurs (pseudo, message, montant d’un don de bits…). Elle le fait uniquement pour les afficher pendant votre live, sans les conserver après la fermeture de l’application, sans les vendre et sans les transmettre à l’éditeur.</p>
<p>Si un spectateur vous demande de retirer un message affiché, vous pouvez le masquer depuis la console. Les règles de Twitch s’appliquent aussi : voir les <a href="https://www.twitch.tv/p/legal/terms-of-service/">Conditions d’utilisation de Twitch</a>.</p>` },
    { id: 'finalites', t: 'Finalités et bases légales', h: `
<div class="scroll"><table>
<thead><tr><th>Finalité</th><th>Base légale (RGPD, art. 6)</th></tr></thead>
<tbody>
<tr><td>Afficher le site et le sécuriser (journaux de l’hébergeur)</td><td>Intérêt légitime : faire fonctionner et protéger le site</td></tr>
<tr><td>Afficher la dernière version disponible</td><td>Intérêt légitime : informer avant le téléchargement</td></tr>
<tr><td>Répondre à vos messages (e-mail, signalement sur GitHub)</td><td>Intérêt légitime : traiter votre demande</td></tr>
<tr><td>Mises à jour automatiques de l’application</td><td>Intérêt légitime : corriger les bugs et failles de sécurité</td></tr>
<tr><td>Connexion à votre compte Twitch</td><td>Exécution du service que vous demandez ; vous pouvez la retirer à tout moment</td></tr>
</tbody></table></div>` },
    { id: 'durees', t: 'Durées de conservation', h: `
<ul>
  <li>E-mails de support : 12 mois après le dernier échange, puis suppression.</li>
  <li>Signalements GitHub (issues) : publics et conservés par GitHub tant que vous ne les supprimez pas.</li>
  <li>Données de l’application : sur votre PC, jusqu’à ce que vous les supprimiez.</li>
  <li>Messages du chat Twitch : en mémoire, effacés à la fermeture de l’application.</li>
</ul>` },
    { id: 'destinataires', t: 'Destinataires', h: `
<p>Les seuls destinataires sont : l’éditeur (pour les messages que vous lui envoyez) et les prestataires cités plus haut (GitHub, Twitch, VDO.Ninja), chacun pour son propre service. Aucune donnée n’est vendue ni louée.</p>` },
    { id: 'transferts', t: 'Transferts hors de l’Union européenne', h: `
<p>GitHub, Inc. et Twitch Interactive, Inc. sont établis aux États-Unis. Les données qu’ils traitent peuvent donc y être transférées. GitHub déclare s’appuyer sur le Data Privacy Framework UE–États-Unis et sur les clauses contractuelles types de la Commission européenne ; consultez leurs politiques respectives pour le détail.</p>` },
    { id: 'droits', t: 'Vos droits', h: `
<p>Vous disposez d’un droit d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité de vos données, ainsi que du droit de définir des directives sur leur sort après votre décès.</p>
<p>Pour les exercer, écrivez à ${M}. Une réponse vous sera apportée dans un délai d’un mois. Pour les données détenues par GitHub, Twitch ou VDO.Ninja, adressez-vous directement à eux.</p>
<p>Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la <a href="https://www.cnil.fr/fr/plaintes">CNIL</a>.</p>` },
    { id: 'cookies', t: 'Cookies', h: `
<p>Le site ne dépose aucun cookie et n’utilise ni stockage local ni outil de suivi. Détails sur la page <a href="cookies.html">Cookies</a>.</p>` },
    { id: 'securite', t: 'Sécurité', h: `
<p>Les données de l’application restent sur votre PC ; leur protection dépend aussi de la sécurité de votre session Windows. La console est protégée par un mot de passe, stocké sous forme d’empreinte. Le jeton Twitch est chiffré avec la protection de données de Windows : seul votre compte Windows, sur ce PC, peut le relire. Le site est servi en HTTPS.</p>` },
    { id: 'mineurs', t: 'Mineurs', h: `
<p>Le site ne collecte pas de données personnelles et l’application ne demande pas d’âge. L’utilisation d’un compte Twitch est soumise à l’âge minimum fixé par Twitch (13 ans, avec l’accord des parents selon le pays). En France, un mineur de moins de 15 ans a besoin de l’accord d’un parent pour consentir seul à un traitement de ses données en ligne.</p>` },
    { id: 'modifications', t: 'Modifications', h: `
<p>Cette politique peut évoluer, notamment si l’application ajoute une fonction qui traite des données. La date de mise à jour figure en bas de page ; les changements importants seront signalés dans le <a href="changelog.html">changelog</a>.</p>` }
  ]
});

/* ---------------------------------------------------------------- Cookies */
page({
  file: 'cookies.html', title: 'Cookies', kicker: 'Traceurs', h1: 'Cookies',
  desc: 'Le site Streampack Kaelyx ne dépose aucun cookie et n’utilise aucun traceur.',
  intro: 'Ce site ne dépose aucun cookie, n’utilise aucun outil de mesure d’audience et n’enregistre rien dans votre navigateur. C’est pourquoi aucun bandeau de consentement ne s’affiche.',
  sections: [
    { id: 'etat', t: 'Ce que fait le site', h: `
<div class="scroll"><table>
<thead><tr><th>Élément</th><th>Utilisé ?</th><th>Détail</th></tr></thead>
<tbody>
<tr><td>Cookies</td><td>Non</td><td>Aucun cookie déposé par le site.</td></tr>
<tr><td>Mesure d’audience (Google Analytics, Matomo, Plausible…)</td><td>Non</td><td>Aucune statistique de visite.</td></tr>
<tr><td>Polices de caractères</td><td>Hébergées sur le site</td><td>Aucune requête vers Google Fonts.</td></tr>
<tr><td>Stockage local du navigateur</td><td>Non</td><td>Rien n’est enregistré dans votre navigateur.</td></tr>
<tr><td>Vidéos intégrées, boutons de partage</td><td>Non</td><td>La vidéo de démonstration est un fichier du site, sans lecteur tiers.</td></tr>
<tr><td>Script tiers</td><td>Non</td><td>Une seule requête vers l’API publique de GitHub, sans cookie, pour afficher la version disponible.</td></tr>
</tbody></table></div>
<p>L’hébergeur GitHub peut, de son côté, utiliser des cookies strictement nécessaires sur ses propres pages (github.com), par exemple lorsque vous ouvrez la page des versions. Voir la <a href="https://docs.github.com/fr/site-policy/privacy-policies/github-cookies">politique de GitHub sur les cookies</a>.</p>` },
    { id: 'appli', t: 'Et dans l’application ?', h: `
<p>L’application n’est pas un site web : elle n’utilise pas de cookies de suivi. La console mémorise localement le dernier onglet ouvert et votre session de connexion. Le lecteur Twitch intégré pour les POV peut déposer ses propres cookies dans l’application, comme sur twitch.tv.</p>` },
    { id: 'evolution', t: 'Si cela change', h: `
<p>Si un outil de mesure d’audience ou un contenu tiers était ajouté, cette page serait mise à jour avant sa mise en ligne. Un choix vous serait demandé avant tout dépôt de traceur non indispensable, avec la possibilité de refuser aussi simplement que d’accepter.</p>` }
  ]
});

/* ---------------------------------------------------------------- CGU */
page({
  file: 'cgu.html', title: 'Conditions d’utilisation', kicker: 'Règles d’utilisation', h1: 'Conditions d’utilisation',
  desc: 'Conditions générales d’utilisation de l’application gratuite Streampack Kaelyx et de son site.',
  intro: 'Les règles d’utilisation de l’application Streampack Kaelyx et de ce site. En installant ou en utilisant l’application, vous les acceptez.',
  sections: [
    { id: 'objet', t: 'Objet', h: `<p>Ces conditions encadrent l’accès au site et l’utilisation de l’application <b>Streampack Kaelyx</b>, qui permet d’afficher des overlays de live (scènes, POV des joueurs, scoreboard, alertes…) dans OBS Studio ou Streamlabs Desktop.</p>` },
    { id: 'definitions', t: 'Définitions', h: `
<ul>
  <li><b>Éditeur :</b> ${NAME}, qui édite le site et l’application.</li>
  <li><b>Application :</b> le logiciel Streampack Kaelyx pour Windows, ses mises à jour et sa documentation.</li>
  <li><b>Utilisateur :</b> toute personne qui installe ou utilise l’application (caster, membre de l’équipe, régie).</li>
  <li><b>Services tiers :</b> Twitch, VDO.Ninja, OBS Studio, Streamlabs, GitHub et tout autre service auquel l’application se connecte à votre demande.</li>
</ul>` },
    { id: 'acces', t: 'Accès et prix', h: `
<p>L’application est fournie <b>gratuitement</b>. Elle est conçue pour l’équipe Kaelyx Esport et son utilisation est encadrée par la licence ci-dessous. Elle nécessite un PC sous Windows 10 ou 11 (64 bits) et une connexion à Internet pour les fonctions en ligne. Les frais de connexion et le matériel restent à la charge de l’utilisateur.</p>` },
    { id: 'twitch', t: 'Compte Twitch et services tiers', h: `
<p>Certaines fonctions passent par des services tiers. Leur utilisation est soumise à leurs propres conditions, que vous devez respecter, notamment les <a href="https://www.twitch.tv/p/legal/terms-of-service/">Conditions d’utilisation de Twitch</a> et ses <a href="https://safety.twitch.tv/s/article/Community-Guidelines">Règles de la communauté</a>.</p>
<ul>
  <li>La connexion d’un compte Twitch est facultative. Elle se fait sur la page officielle de Twitch : l’application ne voit jamais votre mot de passe. Vous pouvez la retirer depuis l’application ou depuis <a href="https://www.twitch.tv/settings/connections">vos connexions Twitch</a>.</li>
  <li>Vous ne diffusez les POV d’un joueur qu’<b>avec son accord</b>, et dans le respect des règles de Twitch sur l’intégration de son lecteur et la rediffusion de contenus.</li>
  <li>L’éditeur n’est pas responsable des interruptions, changements ou restrictions décidés par ces services (par exemple la publicité sur Twitch).</li>
</ul>` },
    { id: 'licence', t: 'Licence d’utilisation', h: `
<p>L’application est distribuée sous une <b>licence propriétaire</b> : tous droits réservés à ${NAME}. Le texte complet figure dans le fichier <a href="${REPO}/blob/main/LICENSE"><code>LICENSE</code></a>.</p>
<ul>
  <li><b>Autorisé :</b> télécharger l’installateur officiel, l’installer et l’utiliser gratuitement, sans le modifier, pour habiller vos propres lives.</li>
  <li><b>Interdit sans accord écrit :</b> copier ou réutiliser le code (y compris celui visible sur GitHub ou contenu dans l’installateur), le modifier, le décompiler hors des cas prévus par la loi, le redistribuer, le vendre ou le louer, l’utiliser pour un logiciel concurrent ou pour entraîner une intelligence artificielle.</li>
  <li>Le code est consultable sur GitHub, mais cette consultation ne donne aucun droit de réutilisation.</li>
  <li>Le nom, le logo et l’identité visuelle Kaelyx appartiennent à l’équipe Kaelyx Esport et ne sont couverts par aucune licence.</li>
</ul>
<p>Pour toute demande d’autorisation : ${M}.</p>` },
    { id: 'mises-a-jour', t: 'Mises à jour', h: `<p>L’application vérifie automatiquement les mises à jour sur GitHub : au lancement, une nouvelle version s’installe tout de suite ; pendant l’utilisation, elle est proposée, jamais imposée en plein live. Elles peuvent corriger des bugs ou des failles, ajouter ou retirer des fonctions. L’éditeur n’est pas tenu de maintenir l’application ni de garantir sa compatibilité avec les futures versions de Windows, d’OBS ou des services tiers.</p>` },
    { id: 'usage', t: 'Utilisation acceptable', h: `
<p>Vous vous engagez à ne pas utiliser l’application pour :</p>
<ul>
  <li>diffuser des contenus illicites, haineux ou portant atteinte aux droits d’autrui ;</li>
  <li>afficher le contenu d’un tiers (vidéo, image, son, logo) sans en avoir le droit ;</li>
  <li>contourner les règles, protections ou publicités des services tiers ;</li>
  <li>exposer la console d’administration sur Internet sans protection.</li>
</ul>
<p>Vous êtes responsable des contenus que vous affichez avec l’application (noms, photos, logos d’équipes, messages du chat).</p>` },
    { id: 'responsabilite', t: 'Responsabilité', h: `
<p>L’application est fournie <b>« en l’état »</b>, sans garantie qu’elle soit exempte d’erreurs ou adaptée à un usage particulier. L’éditeur fait de son mieux pour la rendre fiable, mais un live comporte toujours des imprévus : prévoyez une solution de repli (scène de secours dans OBS, par exemple).</p>` },
    { id: 'limitation', t: 'Limitation de responsabilité', h: `
<p>Dans les limites permises par la loi, l’éditeur ne pourra pas être tenu responsable des dommages indirects (perte d’audience, de revenus, de données, interruption d’un live) liés à l’utilisation ou à l’impossibilité d’utiliser l’application, ni des agissements des services tiers. Cette limitation ne s’applique pas en cas de faute lourde ou intentionnelle, ni aux droits que la loi reconnaît aux consommateurs.</p>` },
    { id: 'propriete', t: 'Propriété intellectuelle', h: `<p>L’application, son code, son design et la marque Kaelyx sont protégés. Les composants tiers sont utilisés selon leurs licences, listées sur la page <a href="credits.html">Crédits & licences</a>. Vous conservez tous vos droits sur vos propres contenus (photos, logos, sons) importés dans l’application.</p>` },
    { id: 'donnees', t: 'Données personnelles', h: `<p>L’application fonctionne en local et n’envoie aucune donnée à l’éditeur. Voir la <a href="confidentialite.html">Politique de confidentialité</a>.</p>` },
    { id: 'fin', t: 'Fin de l’utilisation', h: `<p>Vous pouvez cesser d’utiliser l’application à tout moment en la désinstallant (voir <a href="securite.html#desinstaller">Désinstaller</a>). L’éditeur peut arrêter la distribution ou le développement de l’application à tout moment. En cas de non-respect grave de ces conditions, la licence prend fin automatiquement.</p>` },
    { id: 'modifications', t: 'Modifications', h: `<p>Ces conditions peuvent être modifiées. La version applicable est celle publiée sur cette page ; les changements importants seront signalés dans le <a href="changelog.html">changelog</a>.</p>` },
    { id: 'droit', t: 'Droit applicable', h: `<p>Ces conditions sont soumises au droit français. En cas de difficulté, contactez d’abord ${M} pour trouver une solution amiable ; à défaut, les tribunaux français compétents pourront être saisis. Si vous êtes consommateur, vous gardez le bénéfice des règles protectrices de votre pays de résidence.</p>` }
  ]
});

/* ---------------------------------------------------------------- Installation & sécurité */
const releaseScript = `<script>
// Version, date, taille et empreinte SHA-256 lues sur GitHub (le bouton fonctionne aussi sans ce script)
fetch('https://api.github.com/repos/DevYouen/streampack-kaelyx/releases/latest').then(r => r.ok ? r.json() : null).then(d => {
  if (!d || !d.tag_name) return;
  const a = (d.assets || []).find(x => /Setup\\.exe$/.test(x.name)), set = (id, v) => { const el = document.getElementById(id); if (el && v) el.textContent = v; };
  set('r-ver', d.tag_name.replace(/^v/, ''));
  if (d.published_at) set('r-date', new Date(d.published_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }));
  if (a) { set('r-size', (a.size / 1048576).toFixed(1).replace('.', ',') + ' Mo'); if (a.digest) set('r-sha', a.digest.replace(/^sha256:/, '')); }
  const n = document.getElementById('r-notes'); if (n) n.href = d.html_url;
}).catch(() => {});
</script>
`;
page({
  file: 'securite.html', cur: 'securite', title: 'Installation & sécurité', kicker: 'Télécharger en confiance', h1: 'Installation & sécurité',
  desc: 'Télécharger Streampack Kaelyx, vérifier l’installateur (SHA-256), comprendre l’avertissement SmartScreen, désinstaller et signaler une faille.',
  intro: 'Tout ce qu’il faut pour installer l’application, vérifier que le fichier est authentique et la désinstaller proprement.',
  extraBody: releaseScript,
  sections: [
    { id: 'telecharger', t: 'Télécharger', h: `
<p><a class="btn big" href="${DL}">${ICON_DL}Télécharger pour Windows</a></p>
<div class="safe" aria-labelledby="safe-t">
  <h3 id="safe-t">Fichier officiel</h3>
  <dl>
    <dt>Version</dt><dd id="r-ver">dernière version publiée</dd>
    <dt>Publiée le</dt><dd id="r-date">voir GitHub</dd>
    <dt>Taille</dt><dd id="r-size">environ 100 Mo</dd>
    <dt>Fichier</dt><dd><code>Streampack-Kaelyx-Setup.exe</code></dd>
    <dt>SHA-256</dt><dd><code id="r-sha">affichée sur la page GitHub de la version</code></dd>
  </dl>
  <p><b>Téléchargez uniquement depuis ce site ou depuis <a href="${REL}">github.com/DevYouen/streampack-kaelyx</a>.</b> Toute autre source (Discord, clé USB, site miroir) peut distribuer un fichier modifié.</p>
  <p><a id="r-notes" href="${REL}/latest">Notes de version et historique sur GitHub</a></p>
</div>` },
    { id: 'prerequis', t: 'Prérequis', h: `
<ul>
  <li>Windows 10 ou Windows 11, 64 bits.</li>
  <li>OBS Studio ou Streamlabs Desktop pour afficher les overlays.</li>
  <li>Une connexion Internet pour le chat Twitch, les POV et les mises à jour.</li>
  <li>Pour relayer plusieurs POV en direct : un processeur et une carte graphique récents sont conseillés.</li>
</ul>` },
    { id: 'verifier', t: 'Vérifier le fichier', h: `
<p>L’empreinte SHA-256 identifie le fichier de façon unique : si un seul octet change, elle change. Pour la vérifier :</p>
<ol>
  <li>Ouvrez <b>PowerShell</b> dans le dossier Téléchargements (clic droit sur le dossier › <i>Ouvrir dans le Terminal</i>).</li>
  <li>Tapez : <code>Get-FileHash .\\Streampack-Kaelyx-Setup.exe -Algorithm SHA256</code></li>
  <li>Comparez le résultat avec l’empreinte affichée ci-dessus ou sur la page GitHub de la version. Elles doivent être identiques. Sinon, supprimez le fichier et ne le lancez pas.</li>
</ol>` },
    { id: 'smartscreen', t: 'L’avertissement « Windows a protégé votre ordinateur »', h: `
<p>Au premier lancement, Windows peut afficher cet écran bleu (Microsoft Defender SmartScreen). Il apparaît pour les logiciels qui ne sont pas signés par un certificat de développeur payant ou qui sont encore peu téléchargés. L’installateur de Streampack Kaelyx n’est pas signé à ce jour.</p>
<p>Si vous avez téléchargé le fichier depuis une source officielle et vérifié son empreinte, cliquez sur <b>Informations complémentaires</b>, puis <b>Exécuter quand même</b>. En cas de doute, ne lancez pas le fichier et <a href="support.html">contactez-nous</a>.</p>
<p>Cet avertissement ne veut pas dire que le fichier est dangereux, mais aucune vérification ne garantit une sécurité absolue : gardez Windows et votre antivirus à jour.</p>` },
    { id: 'installer', t: 'Installer', h: `
<ol>
  <li>Lancez <code>Streampack-Kaelyx-Setup.exe</code> : l’installation se fait dans votre dossier utilisateur, sans droits administrateur, puis l’application s’ouvre.</li>
  <li>Choisissez un mot de passe pour la console.</li>
  <li>Dans l’onglet <b>Liens OBS</b>, copiez l’adresse de chaque overlay dans une source <b>Navigateur</b> d’OBS ou de Streamlabs (1920 × 1080).</li>
</ol>
<p>Les mises à jour sont ensuite téléchargées depuis GitHub : au lancement, elles s’installent toutes seules ; pendant l’utilisation, l’application vous propose de les installer, sans jamais redémarrer en plein live.</p>` },
    { id: 'reseau', t: 'Ce que l’application ouvre sur votre PC', h: `
<ul>
  <li>Un petit serveur local, accessible uniquement depuis votre ordinateur (<code>127.0.0.1</code>), qui sert les overlays à OBS et la console.</li>
  <li>L’accès depuis un téléphone du même réseau n’est possible que si vous l’activez volontairement ; la console reste protégée par mot de passe. N’ouvrez jamais ce port sur Internet.</li>
  <li>Les connexions vers Twitch, VDO.Ninja et GitHub décrites dans la <a href="confidentialite.html#app">politique de confidentialité</a>.</li>
</ul>` },
    { id: 'desinstaller', t: 'Désinstaller', h: `
<ol>
  <li>Quittez l’application : clic droit sur l’icône K près de l’horloge › <b>Quitter</b>.</li>
  <li>Ouvrez <b>Paramètres › Applications › Applications installées</b>, cherchez <b>Streampack Kaelyx</b> › <b>Désinstaller</b>.</li>
  <li>Vos réglages et fichiers sont conservés, pour pouvoir réinstaller sans rien perdre. Pour tout supprimer, effacez aussi les dossiers <code>%APPDATA%\\Streampack Kaelyx</code> et <code>Documents\\Streampack Kaelyx</code>.</li>
  <li>Si vous aviez connecté Twitch, vous pouvez aussi retirer l’autorisation dans <a href="https://www.twitch.tv/settings/connections">vos connexions Twitch</a>.</li>
</ol>` },
    { id: 'vulnerabilites', t: 'Signaler une faille de sécurité', h: `
<p>Si vous pensez avoir trouvé une faille de sécurité, <b>ne la publiez pas</b> dans une issue publique. Écrivez à ${M} ou utilisez le <a href="${REPO}/security/advisories/new">signalement privé de GitHub</a>.</p>
<p>Indiquez la version concernée, les étapes pour reproduire et l’impact possible. Vous recevrez un accusé de réception sous 7 jours. Le correctif sera publié dans une mise à jour automatique, et votre signalement crédité si vous le souhaitez. Seule la dernière version publiée reçoit des correctifs de sécurité.</p>` },
    { id: 'support', t: 'Support', h: `<p>Pour une question ou un bug : voir la page <a href="support.html">Support</a>.</p>` }
  ]
});

/* ---------------------------------------------------------------- Crédits & licences */
const C = (name, use, lic, url, attr, risk) => `<tr><td><b>${name}</b></td><td>${use}</td><td><a href="${url}">${lic}</a></td><td>${attr}</td><td>${risk}</td></tr>`;
page({
  file: 'credits.html', title: 'Crédits & licences', kicker: 'Remerciements', h1: 'Crédits & licences',
  desc: 'Composants, polices, services et marques utilisés par Streampack Kaelyx, avec leurs licences.',
  intro: 'Streampack Kaelyx s’appuie sur des projets open source et des services tiers. Merci à leurs auteurs. Voici ce qui est utilisé, sous quelle licence, et les mentions à respecter.',
  sections: [
    { id: 'logiciel', t: 'Composants intégrés à l’application', h: `
<div class="scroll"><table>
<thead><tr><th>Nom</th><th>Usage</th><th>Licence</th><th>Attribution</th><th>Point d’attention</th></tr></thead>
<tbody>
${C('Electron', 'Base de l’application (fenêtres, navigateur intégré)', 'MIT', 'https://github.com/electron/electron/blob/main/LICENSE', 'Copyright (c) Electron contributors, GitHub Inc.', 'Les licences d’Electron et de Chromium sont livrées dans le dossier d’installation (<code>LICENSE.electron.txt</code>, <code>LICENSES.chromium.html</code>) : ne pas les supprimer.')}
${C('Chromium', 'Moteur d’affichage inclus dans Electron', 'BSD-3-Clause et licences tierces', 'https://chromium.googlesource.com/chromium/src/+/HEAD/LICENSE', 'Voir <code>LICENSES.chromium.html</code>', 'Inclut FFmpeg sous licence LGPL 2.1 (bibliothèque <code>ffmpeg.dll</code> remplaçable) : conserver la mention.')}
${C('Node.js', 'Serveur local des overlays (inclus dans Electron)', 'MIT', 'https://github.com/nodejs/node/blob/main/LICENSE', 'Copyright Node.js contributors', 'Aucun.')}
${C('electron-updater', 'Mises à jour automatiques', 'MIT', 'https://github.com/electron-userland/electron-builder/blob/master/LICENSE', 'Copyright (c) 2015 Loopline Systems', 'Aucun.')}
${C('electron-builder', 'Fabrication de l’installateur (outil de développement)', 'MIT', 'https://github.com/electron-userland/electron-builder/blob/master/LICENSE', 'Copyright (c) 2015 Loopline Systems', 'Non distribué, sauf ses scripts d’installation.')}
${C('NSIS', 'Programme d’installation Windows', 'zlib/libpng', 'https://nsis.sourceforge.io/License', 'Nullsoft Scriptable Install System', 'Aucun (licence très permissive).')}
${C('mp4-muxer 5.2.2', 'Fichiers MP4 des replays', 'MIT', 'https://github.com/Vanilagy/mp4-muxer/blob/main/LICENSE', 'Copyright (c) 2023 Vanilagy', 'La licence est livrée avec l’application (<code>mp4-muxer.LICENSE.txt</code>).')}
</tbody></table></div>` },
    { id: 'polices', t: 'Polices de caractères', h: `
<div class="scroll"><table>
<thead><tr><th>Nom</th><th>Usage</th><th>Licence</th><th>Attribution</th><th>Point d’attention</th></tr></thead>
<tbody>
${C('Barlow Condensed', 'Titres du site et des overlays', 'SIL Open Font License 1.1', 'fonts/OFL-Barlow.txt', 'Copyright 2017 The Barlow Project Authors', 'Libre d’usage, y compris commercial. Ne pas vendre la police seule.')}
${C('Inter', 'Textes du site et des overlays', 'SIL Open Font License 1.1', 'fonts/OFL-Inter.txt', 'Copyright 2020 The Inter Project Authors', 'Idem.')}
</tbody></table></div>
<p>Sur ce site, les polices sont hébergées localement. Elles sont aussi intégrées à l’application : aucune requête n’est envoyée à un service de polices.</p>` },
    { id: 'medias', t: 'Logos, images, icônes et sons', h: `
<div class="scroll"><table>
<thead><tr><th>Élément</th><th>Usage</th><th>Droits</th><th>Attribution</th><th>Point d’attention</th></tr></thead>
<tbody>
<tr><td><b>Logo et identité Kaelyx</b></td><td>Overlays, transitions, site</td><td>Propriété de l’équipe Kaelyx Esport ; logo retouché par ${NAME} et utilisé avec l’autorisation de l’équipe</td><td>© Kaelyx Esport</td><td>Non couvert par la licence du logiciel : réutilisation interdite sans l’accord de l’équipe.</td></tr>
<tr><td><b>Icônes de l’interface</b></td><td>Console et overlays</td><td>Dessinées pour le projet</td><td>© Youen DECOU</td><td>Couvertes par la licence du logiciel.</td></tr>
<tr><td><b>Son d’alerte</b> (<code>alert.mp3</code>)</td><td>Overlay d’alertes</td><td>Son original créé pour le projet (synthétisé par programme, sans échantillon externe)</td><td>© Youen DECOU</td><td>Vous pouvez le remplacer par votre propre son dans <code>Documents\\Streampack Kaelyx\\sounds</code>, sous votre responsabilité quant à ses droits.</td></tr>
<tr><td><b>Captures du site</b></td><td>Présentation</td><td>Réalisées avec l’application</td><td>Données de démonstration fictives</td><td>Aucun.</td></tr>
<tr><td><b>Émoticônes Twitch</b></td><td>Affichage du chat</td><td>Propriété de Twitch et des créateurs</td><td>Chargées depuis les serveurs de Twitch</td><td>Affichées dans le cadre du chat, sans être copiées.</td></tr>
</tbody></table></div>` },
    { id: 'services', t: 'Services et logiciels compatibles', h: `
<div class="scroll"><table>
<thead><tr><th>Nom</th><th>Usage</th><th>Conditions</th><th>Mention</th><th>Point d’attention</th></tr></thead>
<tbody>
${C('Twitch et API Twitch', 'Chat, alertes, follows, lecteur vidéo des POV', 'Conditions Twitch et Developer Services Agreement', 'https://legal.twitch.com/legal/developer-agreement/', 'Twitch est une marque de Twitch Interactive, Inc. Streampack Kaelyx n’est ni affilié ni approuvé par Twitch.', 'Voir la section Twitch ci-dessous.')}
${C('OBS Studio', 'Logiciel de diffusion qui affiche les overlays', 'GPL-2.0 (non inclus dans l’application)', 'https://github.com/obsproject/obs-studio/blob/master/COPYING', 'OBS Studio est un projet du OBS Project.', 'L’application ne contient aucun code d’OBS : elle communique avec lui. Pas d’obligation GPL.')}
${C('Streamlabs Desktop', 'Logiciel de diffusion compatible', 'Conditions de Streamlabs', 'https://streamlabs.com/terms', 'Streamlabs est une marque de Logitech.', 'Usage du nom pour indiquer la compatibilité uniquement.')}
${C('StreamElements', 'Widget d’overlay compatible (dossier <code>streamelements/</code>)', 'Conditions de StreamElements', 'https://streamelements.com/terms', 'StreamElements est une marque de StreamElements Inc.', 'Idem.')}
${C('VDO.Ninja', 'Envoi des POV en direct', 'AGPL-3.0 (service utilisé à distance)', 'https://github.com/steveseguin/vdo.ninja/blob/develop/LICENSE.md', 'VDO.Ninja, par Steve Seguin.', 'Le service est chargé depuis vdo.ninja, son code n’est pas redistribué : pas d’obligation AGPL tant que cela reste le cas.')}
${C('GitHub', 'Hébergement du site, du code et des mises à jour', 'Conditions de GitHub', 'https://docs.github.com/fr/site-policy/github-terms/github-terms-of-service', 'GitHub est une marque de GitHub, Inc.', 'Aucun.')}
</tbody></table></div>` },
    { id: 'twitch', t: 'Mentions Twitch', h: `
<p><i>Streampack Kaelyx est un projet indépendant. Il n’est ni affilié à Twitch Interactive, Inc., ni approuvé ou sponsorisé par elle. « Twitch » et le logo Twitch sont des marques de Twitch Interactive, Inc. ou de ses sociétés affiliées.</i></p>
<p>L’application utilise les interfaces publiques de Twitch (chat, EventSub, API Helix) et son lecteur officiel, dans le respect du <a href="https://legal.twitch.com/legal/developer-agreement/">Twitch Developer Services Agreement</a> et des <a href="https://www.twitch.tv/p/legal/terms-of-service/">Conditions d’utilisation de Twitch</a>. Le nom Twitch est utilisé pour décrire la compatibilité ; le logo Twitch n’est utilisé qu’en icône de lien, conformément aux <a href="https://brand.twitch.com/">règles de marque de Twitch</a>.</p>` }
  ]
});

/* ---------------------------------------------------------------- Support & contact */
page({
  file: 'support.html', cur: 'support', title: 'Support & contact', kicker: 'Besoin d’aide ?', h1: 'Support & contact',
  desc: 'Obtenir de l’aide sur Streampack Kaelyx, signaler un bug ou contacter l’éditeur.',
  intro: 'Avant d’écrire, la FAQ et la check-list de la console répondent à la plupart des questions.', updated: false,
  sections: [
    { id: 'aide', t: 'Trouver une réponse', h: `
<ul>
  <li><a href="./#faq">FAQ</a> : installation, Twitch, POV, son, mises à jour.</li>
  <li>Dans l’application : onglet <b>Guide</b> (touche F1) et <b>Check-list</b>, qui indique ce qui manque avant le live.</li>
  <li><a href="${DOC}">Documentation complète</a> (LISEZMOI sur GitHub).</li>
</ul>` },
    { id: 'bug', t: 'Signaler un bug', h: `
<p>Ouvrez une <a href="${REPO}/issues/new">issue sur GitHub</a> (compte GitHub gratuit nécessaire) en précisant :</p>
<ul>
  <li>la version (onglet Réglages de la console) et votre version de Windows ;</li>
  <li>ce que vous faisiez, ce qui s’est passé et ce que vous attendiez ;</li>
  <li>si possible, une capture d’écran.</li>
</ul>
<div class="callout"><p><b>Attention :</b> les issues sont publiques. N’y collez jamais votre mot de passe, votre jeton Twitch, votre Client ID ni le contenu du dossier <code>data</code>.</p></div>` },
    { id: 'contact', t: 'Contacter l’éditeur', h: `
<p>Par e-mail : ${M}. Réponse habituelle sous quelques jours.</p>
<p>Pour une faille de sécurité, suivez la <a href="securite.html#vulnerabilites">procédure dédiée</a>.</p>
<p class="callout"><small>Les informations que vous envoyez (adresse e-mail, message) servent uniquement à vous répondre et sont conservées 12 mois après le dernier échange. Vous pouvez demander leur suppression à tout moment. Voir la <a href="confidentialite.html">politique de confidentialité</a>.</small></p>` }
  ]
});

/* ---------------------------------------------------------------- Changelog */
// Historique écrit dans la page (docs/notes.json) ; les dates et les notes publiées sur GitHub sont ajoutées en direct
const NOTES = JSON.parse(fs.readFileSync(path.join(OUT, 'notes.json'), 'utf8'));
const escH = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const relHtml = Object.entries(NOTES).map(([tag, items]) => `<section class="rel" data-tag="${tag}">
<h3>Version ${tag.slice(1)} <small class="rel-date" style="color:var(--silver);font-weight:500"></small></h3>
<ul>${items.map(i => `<li>${escH(i)}</li>`).join('')}</ul>
<p><a href="${REL}/tag/${tag}">Voir sur GitHub</a></p></section>`).join('\n');
page({
  file: 'changelog.html', title: 'Changelog', kicker: 'Nouveautés', h1: 'Changelog',
  desc: 'Historique des versions de Streampack Kaelyx.',
  intro: 'Les versions publiées, de la plus récente à la plus ancienne. Les mises à jour s’installent automatiquement.', updated: false,
  sections: [{ id: 'versions', t: 'Versions', h: relHtml }],
  extraBody: `<script>
// Dates de publication et notes GitHub (quand elles existent) ajoutées à l'historique
fetch('https://api.github.com/repos/DevYouen/streampack-kaelyx/releases?per_page=50').then(r => r.ok ? r.json() : null).then(list => {
  if (!Array.isArray(list)) return;
  for (const r of list) {
    if (r.draft) continue;
    const sec = document.querySelector('.rel[data-tag="' + r.tag_name + '"]'); if (!sec) continue;
    if (r.published_at) sec.querySelector('.rel-date').textContent = '· ' + new Date(r.published_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
}).catch(() => {});
</script>
`
});

/* ---------------------------------------------------------------- Documentation */
const T = rows => `<div class="scroll"><table><thead><tr><th>${rows[0][0]}</th><th>${rows[0][1]}</th></tr></thead><tbody>${rows.slice(1).map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>`;
page({
  file: 'documentation.html', cur: 'doc', title: 'Documentation', kicker: 'Mode d’emploi', h1: 'Documentation',
  desc: 'Mode d’emploi de Streampack Kaelyx : installation, sources OBS, POV des joueurs, son en dB, Twitch, replay, raccourcis.',
  intro: 'Tout pour préparer et piloter un live avec Streampack Kaelyx. Dans l’application, l’onglet Guide (touche F1) reprend ces étapes avec des boutons Copier.', updated: false,
  sections: [
    { id: 'demarrer', t: 'Démarrer', h: `
<ol>
  <li><a href="securite.html#telecharger">Télécharge l’installateur</a> et lance-le : l’application s’ouvre sur la console.</li>
  <li>Choisis le mot de passe de la console. Au premier lancement, tu peux reprendre les réglages d’un ancien pack (fichier <code>state.json</code>).</li>
  <li>Fermer la fenêtre ne coupe pas les overlays : l’application reste près de l’horloge (icône K). Pour quitter : clic droit sur l’icône › <b>Quitter</b>.</li>
</ol>
<p><b>Mises à jour :</b> à chaque lancement, l’application installe la dernière version toute seule (petite fenêtre « Recherche de mises à jour… »). Pendant l’utilisation, elle vérifie toutes les 30 minutes et propose d’installer, sans jamais redémarrer en plein live.</p>
<p><b>Ton dossier :</b> <code>Documents\\Streampack Kaelyx</code> (clic droit sur l’icône › <i>Dossier photos, masques et stinger</i>) : <code>photos</code>, <code>logos</code>, <code>sounds</code> (un <code>alert.mp3</code> placé ici remplace le son d’alerte), <code>masques</code>, <code>stinger</code> et <code>replays</code>.</p>` },
    { id: 'obs', t: 'Dans OBS ou Streamlabs', h: `
<ul>
  <li>Une <b>source Navigateur</b> par overlay, en <b>1920 × 1080</b>. Les adresses sont dans l’onglet <b>Liens OBS</b> de la console.</li>
  <li>Pour les POV et les alertes, coche <b>Contrôler l’audio via OBS</b> : le son arrive dans le mélangeur.</li>
  <li>Console dans OBS : <i>Docks › Docks de navigateur personnalisés</i>, adresse <code>http://localhost:3000/admin</code>.</li>
  <li>Transition de scène : <i>Stinger</i> avec <code>Documents\\Streampack Kaelyx\\stinger\\kaelyx-stinger.webm</code>, point de transition <b>1200 ms</b>.</li>
  <li>Webcam en biais : filtre <i>Masque d’image/fusion</i> avec un fichier du dossier <code>masques</code>.</li>
</ul>` },
    { id: 'overlays', t: 'Les overlays', h: T([
      ['Overlay', 'Adresse (après http://localhost:3000)'],
      ['Joueur (un par pseudo)', '<code>/p/&lt;pseudo&gt;</code>'],
      ['Scènes : starting soon, pause, fin, souci technique, just chatting', '<code>/scene/starting</code> · <code>/scene/brb</code> · <code>/scene/ending</code> · <code>/scene/tech</code> · <code>/scene/chatting</code>'],
      ['POV des joueurs', '<code>/pov</code> (ou <code>/pov?layout=&lt;id&gt;</code>)'],
      ['Lower third · Ticker · Scoreboard', '<code>/lowerthird</code> · <code>/ticker</code> · <code>/scoreboard</code>'],
      ['Alertes Twitch · Chat (~500 × 800)', '<code>/alerts</code> · <code>/chat</code>'],
      ['Stinger', '<code>/stinger</code>'],
      ['Desk casters · casters en petites cams', '<code>/caster</code> · <code>/caster/pip</code>'],
      ['Cadre webcam seul', '<code>/cam</code> (ou <code>/cam?player=&lt;pseudo&gt;</code>)'],
      ['Roster · Programme · Sponsors · Objectif', '<code>/roster</code> · <code>/programme</code> · <code>/sponsors</code> · <code>/objectif</code>'],
      ['Sondage · Message du chat · Joueur du match · Tournoi', '<code>/sondage</code> · <code>/message</code> · <code>/mvp</code> · <code>/tournoi</code>']
    ]) },
    { id: 'console', t: 'La console', h: `
<ul>
  <li><b>Régie</b> : tout le live sur une page (stinger, animation logo, POV, lower third, comptes à rebours, score, ticker, alertes de test) et la <b>multivue</b> de tous les overlays. Cadre violet = à l’antenne dans OBS.</li>
  <li><b>Check-list</b> : ce qui manque avant le live (overlays ouverts dans OBS, chat Twitch, joueurs, photos, POV…), avec un lien vers le bon réglage.</li>
  <li><b>Ctrl + K</b> : tape une action (« stinger », « brb 5 », « lower nova »…) puis Entrée. <b>Alt + 1…9</b> : change d’onglet.</li>
  <li><b>Tester en privé</b> (lower third, alertes) : l’overlay s’affiche seulement dans l’aperçu de la console.</li>
  <li><b>Réinitialiser</b> : chaque carte a un bouton qui remet les valeurs d’origine, avec « Annuler » pendant 10 secondes.</li>
  <li><b>Configurations enregistrées</b> (Réglages) : enregistre toute la configuration d’un événement et recharge-la en un clic.</li>
</ul>` },
    { id: 'raccourcis', t: 'Raccourcis clavier', h: T([
      ['Action', 'Raccourci'],
      ['Stinger', '<b>Ctrl + Maj + S</b> dans la console · <b>Ctrl + Alt + S</b> partout (raccourci global)'],
      ['Animation logo des POV', 'Ctrl + Maj + P · Ctrl + Alt + P'],
      ['Lower third · Ticker · Scoreboard', 'Ctrl + Maj + L / D / B · Ctrl + Alt + L / D / B'],
      ['Sponsors · Objectif', 'Ctrl + Alt + K · Ctrl + Alt + O'],
      ['Mettre en grand le joueur 1 à 8', 'Ctrl + Alt + F1 … F8'],
      ['Replay OBS (ralenti : + Maj)', 'Ctrl + Alt + R'],
      ['Replay de la POV du joueur 1 à 8', 'Ctrl + Alt + Maj + F1 … F8']
    ]) + `<p>Les raccourcis globaux marchent même dans le jeu ou dans OBS ; ils se coupent dans Réglages. Stream Deck : action « Raccourci clavier », ou extension <i>Web Requests</i> avec les adresses de Réglages › Stream Deck.</p>` },
    { id: 'pov', t: 'POV des joueurs', h: `
<p>Une seule source <code>/pov</code> en 1920 × 1080, avec <i>Contrôler l’audio via OBS</i> coché.</p>
<ul>
  <li><b>En direct</b> (onglet POV) : choisis la mise en page (Solo, Duo, Côte à côte, Quatuor ou les tiennes), puis clique sur un joueur pour le mettre en grand.</li>
  <li><b>Éditeur</b> : glisse les POV, plaques, cams et logo dans l’écran 16:9, avec aimantation aux bords et au centre.</li>
  <li><b>Sources</b>, pour chaque joueur : <i>Live Twitch</i> (tu écris sa chaîne), <i>Envoi direct</i> par VDO.Ninja (sans décalage, le joueur ouvre son lien personnel) ou <i>Source OBS</i> (un trou transparent pour ta propre capture).</li>
  <li><b>Démarrage automatique</b> : les POV démarrent seules et sont relancées toutes les 5 secondes si elles s’arrêtent. Une chaîne hors ligne repart dès qu’elle revient en live.</li>
  <li><b>Transition</b> entre mises en page : Logo Kaelyx (durée Courte 2 s, Normale 2,6 s ou Éclair 1,6 s), Bande oblique, Fondu ou Aucune.</li>
  <li><b>Publicités Twitch</b> : elles passent normalement. Si une pub reste figée, l’application relance le flux toute seule ; elle ne bloque jamais les publicités.</li>
</ul>
<div class="callout"><p>Ne relaie une POV qu’avec l’accord du joueur.</p></div>` },
    { id: 'son', t: 'Son des POV en dB', h: `
<ul>
  <li>Pour chaque joueur : un <b>Plafond</b> (niveau maximum, de −60 à 0 dBFS, −12 par défaut) et un <b>Gain</b> (−30 à +12 dB), réglables pendant le direct. Le vu-mètre montre le niveau réellement envoyé et l’action du limiteur.</li>
  <li><b>Qui on entend</b> : la POV principale (par défaut), toutes les POV, ou personne.</li>
  <li><b>Plafond garanti</b> : l’application lit chaque POV, fait passer son son dans un limiteur, puis l’envoie à <code>/pov</code> sur ton PC. Le son ne dépasse jamais le plafond, dans OBS comme dans Streamlabs. Tant que ce relais n’est pas prêt, la POV reste muette.</li>
  <li>L’aperçu de la console est toujours muet : le son ne sort que dans OBS ou Streamlabs.</li>
</ul>` },
    { id: 'twitch', t: 'Twitch', h: `
<p>Onglet <b>Twitch</b> › Chaîne : écris le nom de la chaîne. Cela suffit pour le <b>chat</b> (<code>/chat</code>) et les alertes <b>sub, gift, bits et raid</b>. Le chat est lu en lecture seule, sans compte, et n’est pas enregistré.</p>
<p>Les <b>follows</b> demandent une connexion Twitch, une seule fois :</p>
<ol>
  <li>Sur <a href="https://dev.twitch.tv/console">dev.twitch.tv/console</a> › <i>Register Your Application</i>.</li>
  <li>OAuth Redirect URL : <code>http://localhost:3000/twitch-auth</code> · Catégorie : <i>Broadcaster Suite</i> · Type de client : <i>Public</i>.</li>
  <li>Colle le Client ID dans l’onglet Twitch, puis clique sur <b>Connecter Twitch</b> avec le compte de la chaîne ou d’un modérateur.</li>
</ol>
<p>L’application ne demande que l’autorisation de lire les followers. Le jeton est chiffré sur ton PC et révoqué quand tu cliques sur « Déconnecter ».</p>
<p>Les <b>dons</b> ne passent pas par Twitch : garde ton widget StreamElements pour eux et décoche ses autres alertes, sinon chaque sub apparaîtra en double.</p>` },
    { id: 'interactif', t: 'Interactif et tournoi', h: `
<ul>
  <li><b>Sondage</b> : 2 à 4 choix, les spectateurs tapent 1, 2… dans le chat (un vote par compte).</li>
  <li><b>Message du chat à l’écran</b> et <b>Joueur du match</b> (photo, pseudo et jusqu’à 4 stats).</li>
  <li><b>Tournoi</b> : 4, 8 ou 16 équipes ; écris le premier tour puis les scores, le vainqueur passe au tour suivant.</li>
  <li><b>Replay OBS</b> : renseigne le WebSocket d’OBS dans l’onglet Interactif, active le tampon de relecture d’OBS, puis clique sur <b>Préparer OBS</b>.</li>
</ul>` },
    { id: 'replay', t: 'Replay des POV', h: `
<ul>
  <li>Onglet Interactif › <b>Replay des POV</b> : l’application garde en continu les dernières secondes (10 à 60 s) de chaque POV.</li>
  <li>Rejouer : bouton du joueur dans la Régie, Ctrl + Alt + Maj + F1…F8, Ctrl + K ou Stream Deck ; option Ralenti.</li>
  <li>Le replay passe en plein écran dans la source <code>/pov</code>, entre deux transitions logo. Option : copie MP4 dans <code>Documents\\Streampack Kaelyx\\replays</code>.</li>
  <li>Compte 3 à 6 Mb/s et un peu de carte graphique par POV enregistrée. Les POV « Source OBS » ne peuvent pas être enregistrées.</li>
</ul>` },
    { id: 'mot-de-passe', t: 'Mot de passe de la console', h: `
<ul>
  <li>Demandé à chaque ouverture de la console (fenêtre, dock OBS, navigateur). <b>Les overlays n’en ont jamais besoin.</b></li>
  <li>Pour le changer : Réglages › Sécurité. Les autres appareils sont déconnectés.</li>
  <li>Oublié : quitte l’application, supprime <code>auth.json</code> dans <code>%APPDATA%\\Streampack Kaelyx\\data</code>, puis relance.</li>
</ul>` },
    { id: 'depannage', t: 'Dépannage', h: `
<ul>
  <li><b>« Le port 3000 est déjà utilisé »</b> : un ancien pack (fenêtre noire) est encore ouvert. Ferme-le puis relance l’application.</li>
  <li><b>Une POV Twitch ne s’affiche pas</b> : vérifie le nom de la chaîne et qu’elle est en live. Quelques secondes de décalage sont normales.</li>
  <li><b>Pas de son de POV dans OBS</b> : coche <i>Contrôler l’audio via OBS</i> sur la source <code>/pov</code> et vérifie « Qui on entend » dans l’onglet POV.</li>
  <li><b>Les alertes ne s’affichent pas</b> : la source <code>/alerts</code> doit être dans la scène ; la Check-list le signale.</li>
  <li>Toujours bloqué ? Voir <a href="support.html">Support</a>.</li>
</ul>` }
  ]
});

/* ---------------------------------------------------------------- Sitemap */
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...PAGES].map(f => `  <url><loc>${SITE}${f}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
console.log('ok sitemap.xml');
