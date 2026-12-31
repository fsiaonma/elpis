FROM scratch
ARG REVISION
LABEL org.opencontainers.image.source="https://github.com/fsiaonma/elpis" \
      org.opencontainers.image.revision="${REVISION}" \
      org.opencontainers.image.title="elpis-site"
COPY site /site
USER 65532:65532
EXPOSE 8080 8443
ENTRYPOINT ["/site"]
