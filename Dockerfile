FROM rust:1-slim AS wasm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends binaryen curl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && rustup target add wasm32-unknown-unknown \
  && curl -fsSL https://wasm-bindgen.github.io/wasm-pack/installer/init.sh | sh
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN wasm-pack build crates/ragebait-sim --target web --release --out-dir ../../src/sim/pkg

FROM node:22-alpine AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html style.css tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY --from=wasm /app/src/sim/pkg ./src/sim/pkg
RUN npm run typecheck && npx vite build

FROM nginx:alpine
ENV PORT=80
RUN mkdir -p /etc/nginx/templates \
  && printf 'server {\n  listen ${PORT};\n  listen [::]:${PORT};\n  root /usr/share/nginx/html;\n  index index.html;\n}\n' > /etc/nginx/templates/default.conf.template
COPY --from=web /app/dist /usr/share/nginx/html
EXPOSE 80
