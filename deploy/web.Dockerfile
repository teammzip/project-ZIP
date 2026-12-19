# 화면 + Nginx 이미지 (빌드 컨텍스트는 저장소 루트): docker build -f deploy/web.Dockerfile -t zip-web .
FROM node:22 AS build
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# 화면 코드가 ../shared(음력 자료)를 읽으므로 frontend 와 같은 레벨에 복사해요.
COPY shared/ /src/shared/
# npm run build 는 VITE_USE_MOCK 을 false 로 고정하고 API 를 상대 경로 /api 로 불러요.
RUN npm run build

FROM nginx:1.27-alpine
# 서버의 컨테이너는 열 수 있는 파일이 프로세스마다 1024개라, 한도(worker_rlimit_nofile)도 함께 올려야 4096이 실제로 적용돼요.
# 프록시 요청 하나가 연결 2개(브라우저 · backend)를 써서 기본 1024로는 동시 사용자 200명에서 모자랐어요(2026-12-19 부하 시험).
RUN sed -i 's/worker_connections  1024;/worker_connections  4096;/' /etc/nginx/nginx.conf \
    && grep -q 'worker_connections  4096;' /etc/nginx/nginx.conf \
    && sed -i '/^worker_processes/a worker_rlimit_nofile 8192;' /etc/nginx/nginx.conf \
    && grep -q '^worker_rlimit_nofile 8192;' /etc/nginx/nginx.conf
# /etc/nginx/templates/*.template 은 시작할 때 환경변수(DOMAIN)가 채워져 conf.d 로 들어가요.
COPY deploy/nginx/zip.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/frontend/dist /usr/share/nginx/html
EXPOSE 80 443
