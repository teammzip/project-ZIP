# 백엔드 이미지 (빌드 컨텍스트는 저장소 루트): docker build -f deploy/backend.Dockerfile -t zip-backend .
# processResources 가 ../shared, ../db 를 jar 에 넣으므로 backend 와 같은 레벨의 폴더를 함께 복사해요.
FROM eclipse-temurin:17-jdk AS build
WORKDIR /src
COPY backend/ backend/
COPY shared/ shared/
COPY db/flyway/ db/flyway/
COPY db/migrations/ db/migrations/
WORKDIR /src/backend
# Windows 에서 받은 gradlew 의 CRLF 로 실행이 깨지지 않게 해요.
RUN sed -i 's/\r$//' gradlew && chmod +x gradlew && ./gradlew bootJar -x test --no-daemon

FROM eclipse-temurin:17-jre
RUN useradd --system --uid 10001 --create-home zip \
    && mkdir -p /data/uploads && chown -R zip:zip /data
WORKDIR /app
COPY --from=build /src/backend/build/libs/backend-0.0.1-SNAPSHOT.jar /app/backend.jar
USER zip
# 사진은 반드시 볼륨(/data/uploads)에 둬요. 재배포해도 남아야 해요.
ENV ZIP_UPLOAD_DIR=/data/uploads \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -Dfile.encoding=UTF-8"
VOLUME /data/uploads
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/backend.jar"]
