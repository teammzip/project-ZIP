FROM node:22-bookworm-slim AS node
FROM eclipse-temurin:17-jdk AS jdk
FROM mysql:8.0.46

COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/bin/taskset /usr/local/bin/taskset
COPY --from=jdk /opt/java/openjdk /opt/java/openjdk
ENV JAVA_HOME=/opt/java/openjdk LANG=C.UTF-8 TZ=UTC

WORKDIR /opt/zip-trial
COPY backend/src/main/java/com/zip/backend/community/CommunityRepository.java backend/src/main/java/com/zip/backend/community/
COPY db/tests/community-search/ db/tests/community-search/
COPY --from=bootjar /backend-0.0.1-SNAPSHOT.jar /opt/zip-trial/backend.jar
RUN mkdir runtime && node db/tests/community-search/nori-backend-classpath.cjs \
    /opt/zip-trial /opt/zip-trial/runtime /opt/zip-trial/backend.jar > runtime/classpath \
    && mkdir db/private && chown 10001:10001 db/private

USER 10001:10001
ENTRYPOINT ["/bin/sh", "-c", "exec \"$JAVA_HOME/bin/java\" -cp \"$(cat runtime/classpath)\" com.zip.backend.BackendApplication"]
