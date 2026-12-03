FROM node:26.13.1-bookworm@sha256:b7087bc4d973034b30854b378ba107f9fab622b47514cb7e2592e41b8bab8d49
WORKDIR /opt/source-deps
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund \
 && chmod -R a+rwX /opt/source-deps \
 && rm -rf /root/.npm
WORKDIR /work
