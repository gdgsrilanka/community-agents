# One image per agent, with the web service and (if the agent has one) the job:
#   docker build --build-arg AGENT=hello -t hello .
FROM oven/bun:1.4.4 AS build
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile
ARG AGENT
RUN test -f "agents/$AGENT/src/server.ts" \
  || { echo "No agent called '$AGENT'. Pass --build-arg AGENT=<directory in agents/>." >&2; exit 1; }
RUN cd "agents/$AGENT/src" \
  && bun build server.ts $(ls job.ts 2>/dev/null) --target=node --outdir=/out

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./dist
RUN echo '{"type":"module"}' > package.json
USER node
CMD ["node", "dist/server.js"]
