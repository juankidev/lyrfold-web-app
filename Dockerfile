# Production-like image of the web app, built against the real API (`--configuration api`).
# nginx serves the static build and forwards `/api` to the API, like `proxy.conf.json` does
# for `ng serve`. Build: `docker build -t lyrfold-web .`
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx ng build --configuration api

FROM nginx:alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/lyrfold-web/browser /usr/share/nginx/html
EXPOSE 80
