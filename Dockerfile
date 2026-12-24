# Opsyla sur un serveur. À utiliser avec compose.serveur.yml, qui ajoute l'adresse https : voir docs/serveur.md.
FROM node:22-alpine
RUN apk add --no-cache git && mkdir /donnees && chown node:node /donnees
WORKDIR /opsyla
COPY public ./public
COPY serveur ./serveur
COPY exemples ./exemples
COPY LICENSE NOTICE ./
ENV NODE_ENV=production DOSSIER_DONNEES=/donnees ECOUTE=0.0.0.0 PORT=8090 HOME=/tmp
USER node
VOLUME /donnees
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["node", "-e", "fetch('http://127.0.0.1:8090/sante').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "serveur/server.js"]
