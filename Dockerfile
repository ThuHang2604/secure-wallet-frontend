# For running the whole stack locally and in the E2E tests; the online demo is built by Vercel.
# Base images are pinned by digest, so a rebuild cannot silently pick up a different one
FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The API is on the same origin, behind nginx
RUN VITE_API_BASE_URL=/ npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /build/dist /usr/share/nginx/html
