# Dépannage

[Retour à la présentation](../README.md) | [English](en/troubleshooting.md)

## Démarrer et se connecter

| Ce que vous voyez | Que faire |
| --- | --- |
| `EADDRINUSE` au démarrage | Le port est déjà pris, souvent par un autre studio ouvert. Arrêtez-le, ou démarrez avec `PORT=8100`. |
| « n8n ne répond pas. Vérifiez qu'il est démarré. » | Ouvrez l'adresse de n8n dans le navigateur. Vérifiez que son conteneur ou son service tourne. |
| « n8n n'a pas accepté le studio » | Activez l'accès MCP dans les réglages de n8n, puis recommencez. |
| « Le premier rattachement doit être fait par le propriétaire ou un administrateur de ce n8n. » | Demandez à cette personne de faire le premier rattachement. Les autres entrent ensuite avec leur compte. |
| « Adresse refusée. » | Ouvrez le studio par `http://localhost:8090`, pas par le nom de l'ordinateur ni son adresse réseau. Sur un serveur, ouvrez exactement l'adresse de `ADRESSE_PUBLIQUE`. |
| Une application a disparu de votre liste, ou « Application introuvable » | Elle n'est pas partagée avec vous. Demandez un droit à la personne qui la gère. |
| « Ce geste est réservé aux personnes qui gèrent cette application. » | Voir [les droits](equipe.md). |
| « Votre session est terminée. » | Rechargez la page et reconnectez-vous. |

## Publier

| Ce que vous voyez | Que faire |
| --- | --- |
| Un point signalé sur une étape ou un bloc | Ouvrez l'élément : le message dit ce qui manque. |
| « n8n n'a pas encore cet accès » | Ajoutez l'accès SMTP dans n8n, menu Credentials, puis publiez de nouveau. |
| « Une publication est déjà en cours. » | Attendez quelques instants. |
| La publication s'interrompt après plusieurs essais rapprochés | n8n limite le nombre de demandes. Attendez quelques minutes et recommencez : la publication reprend sans créer de doublon. |
| « À republier » | Le studio a été mis à jour depuis la publication. L'application fonctionne ; publiez-la pour qu'elle profite de la nouvelle version. |
| « Cette application a été modifiée ailleurs. » | Elle est ouverte dans un autre onglet. Rechargez la page. |

## Utiliser une application

| Ce que vous voyez | Que faire |
| --- | --- |
| Un changement n'apparaît pas dans l'application | Publiez-la. L'éditeur affiche « Modifiée depuis la publication ». |
| Une modification faite dans n8n n'apparaît pas | L'application la montre au bout d'une minute au plus. |
| Une liste de choix est vide | Elle prend ses choix dans une autre table. Ajoutez des lignes à cette table. |
| « Cette application est en test. » | Connectez-vous au studio, ou passez la branche en intégration. |
| « Ajoutez d'abord un utilisateur » | Les modes intégration et production demandent au moins un compte. Créez-le dans « Réglages de l'application », puis « Utilisateurs ». |
| Un e-mail n'est pas parti | Sur une branche autre que `main`, hors production, les e-mails sont seulement notés dans le suivi. Sinon, consultez l'onglet Executions de n8n. |
| « Le processus n8n n'a pas abouti. » | L'onglet Executions de n8n montre l'étape en cause. |
| Un document est refusé | PDF ou image (PNG, JPEG, WebP), 8 Mo au plus. |
| Une personne n'a pas reçu le lien de mot de passe | Son compte doit avoir une adresse e-mail et l'envoi doit être activé. Sinon, sa demande s'affiche sur la page « Utilisateurs ». |
| « Ce lien n'est plus valable. » | Il sert une seule fois, pendant une heure. Demandez-en un autre. |
| Une application manque sur la page parent d'un groupe | La personne n'y a pas de profil, ou l'application est en test, archivée ou pas publiée. |

## IA

| Ce que vous voyez | Que faire |
| --- | --- |
| « n8n n'a toujours pas d'accès Anthropic » ou OpenAI | Créez l'accès dans n8n, menu Credentials, puis cliquez sur « J'ai ajouté l'accès ». |
| L'IA locale ne répond pas depuis n8n | Si n8n est dans Docker, vérifiez `HOTE_VU_DE_N8N` et que l'IA accepte les connexions venues de Docker. |
| L'agent n'est plus appelé | Le budget mensuel est peut-être atteint. Voyez « IA des agents ». |

Pour signaler un problème, ouvrez un [ticket](https://github.com/lyrrastudio/Opsyla/issues) avec la version de Node et de n8n, ce que vous avez fait et le message obtenu. N'y mettez ni clé, ni mot de passe, ni donnée réelle.
