# Chat d'équipe — plan d'implémentation

Salon de discussion commun entre les utilisateurs connectés, identifiés par leur profil.

## 1. Synthèse

### Points compris
- **C1** Un salon commun unique, visible par tous les utilisateurs connectés, tous rôles confondus.
- **C2** Chaque message affiche nom, rôle et avatar à initiales (pas de photo, pas de migration sur `users`).
- **C3** Texte seul, historique par curseur.
- **C4** Scroll infini vers le haut : derniers messages d'abord, anciens chargés en remontant.
- **C5** Compteur de non lus dans le menu et son, comme les notifications.
- **C6** Présence « en ligne ».
- **C7** Temps réel via un flux SSE, sur le modèle de `packages/merlebleu-api/src/features/notification/notification.controller.ts:21`.

### Décisions
- **D1** Le message garde un snapshot du nom et du rôle de l'auteur. `authorId` est nullable : supprimer un utilisateur n'est pas bloqué.
- **D2** Pas de purge des messages.
- **D3** Présence en mémoire, instance unique.
- **D4** Pas de suppression ni d'édition de message en V1, pas de `deletedAt`.
- **D5** Pas de son ni de non lu quand la page du chat est ouverte et l'onglet visible.

### Hypothèses
- **H1** Page dédiée `/chat`, accessible par un bouton dans le rail (confirmé sur maquette).
- **H2** Aucune librairie de limitation de débit installée : ajout de `@nestjs/throttler` (à valider).
- **H3** Non lus via une table `chat_reads(userId, lastReadAt)`, sans toucher à l'entité `User`.
- **H4** Flux SSE du chat séparé de celui des notifications. À regrouper si la limite de connexions pose problème.

### Améliorations
- Retenues : **A1** états vide / chargement / erreur d'envoi, **A2** envoi optimiste, **A3** séparateurs de date et groupement par auteur, **A4** Entrée envoie, Maj+Entrée saute une ligne.
- Rejetées : option de coupure du son, `deletedAt`.
- Reportées : messages privés, suppression de messages, photo de profil.

### Points de vigilance
- **V1** Suppression d'un utilisateur (couvert par D1).
- **V3** Présence en mémoire : une seule instance.
- **V4** Limite de 6 connexions SSE par domaine en HTTP/1.1.
- **V5, V8** Pagination par curseur, index `(createdAt, id)`.
- **V7** 1000 caractères max (Zod partagé) et limitation de débit (~20 messages/minute).
- **V9** Non lus basés sur `lastReadAt`.
- **V10** Reconnexion SSE et resynchronisation depuis le dernier id.
- **V11** `synchronize: true` dans `app.module.ts:30` : aucune migration versionnée, à traiter avant la production.

### Hors périmètre
Messages privés, suppression/édition, pièces jointes, photos de profil, mentions, réactions, purge automatique, multi-instance, notifications push navigateur.

## 2. Plan d'implémentation

### Étape 1 — `@merlebleu/shared` (C1 à C4, V7)
- Créer `src/domain/chat/` : `ChatMessage`, `ChatMessageDto`, `SendChatMessageDto` (schéma Zod, 1 à 1000 caractères), `ChatOnlineUserDto`, page à curseur.
- Réutiliser `UserRole` (`src/domain/identity/user/user.ts`) et les types de pagination existants.
- Lancer `npm run generate:barrels`.

### Étape 2 — API `packages/merlebleu-api/src/features/chat/` (D1, V3, V5, V8, V9, V10)
- Entities : `chat_messages` (snapshot `authorName`/`authorRole`, `authorId` nullable `SET NULL`, index `(createdAt, id)`), `chat_reads(userId, lastReadAt)`.
- Endpoints : `GET /chat/messages?before&limit`, `POST /chat/messages`, `GET /chat/unread-count`, `PATCH /chat/read`, `GET /chat/online`, `@Sse('stream')`.
- Présence : `Map<userId, nombre de flux>` en mémoire.
- Validation `nestjs-zod`, Swagger, `@CurrentUser()` comme dans `notification.controller.ts`.
- Ajouter `@nestjs/throttler` (H2) sur `POST /chat/messages`.
- Brancher le module dans le module racine.
- Risque : suppression d'un utilisateur, vérifier le `SET NULL` (V1, V11).

### Étape 3 — App `packages/merlebleu-app/src/app/features/chat/` (A1 à A4, C5, C6, D5)
- Route lazy `/chat`, composant de page, `ChatService` en signals sur le modèle de `shared/services/notification.service.ts` (`EventSource`, resynchronisation à `onopen`, V10).
- Envoi optimiste avec états envoyé / échec / réessayer (A2, A1).
- Scroll infini par curseur vers le haut, pastille « nouveaux messages » (C4).
- Bouton Chat avec pastille dans `app-layout.html` et `app-layout.ts`, au-dessus de la cloche ; son réutilisé depuis `playNotificationSound`, coupé si le chat est visible (D5).
- Erreurs via `httpErrorInterceptor` existant. Mode sombre via les classes `dark:`.
- Mockup : voir « Maquettes finales ».

### Étape 4 — Tests
- Jest : service et contrôleur (curseur, rate limit, snapshot d'auteur, présence, non lus).
- e2e API : envoi, lecture paginée, 401 sans session.
- Karma/Jasmine : `ChatService` et composant (états vide, erreur, envoi optimiste).

### Étape 5 — Vérification
- `npm run lint`, `npm run build`, `npm test`.
- Test manuel avec deux navigateurs (messages en direct, présence, non lus, reconnexion).
- Smoke test navigateur du parcours complet.

## 3. Maquettes finales

Source interactive : [chat.html](mockups/chat.html). Aperçu Artifact (privé, potentiellement éphémère) : https://claude.ai/artifact/KvmFSoJgo6aS8dapac6NN1. Les PNG et le HTML du dépôt font foi.

**Page Chat desktop** (étapes 3)
![chat-desktop](mockups/chat-desktop.png)

**Page Chat mobile** (étape 3)
![chat-mobile](mockups/chat-mobile.png)

**État vide** (A1)
![chat-empty](mockups/chat-empty.png)

**Erreur d'envoi, mobile** (A1, A2)
![chat-error](mockups/chat-error.png)
