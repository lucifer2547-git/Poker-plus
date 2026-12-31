# 构建阶段：编译前端
FROM node:22-slim AS builder
WORKDIR /app
# 国内服务器构建慢时可传：--build-arg NPM_REGISTRY=https://registry.npmmirror.com
ARG NPM_REGISTRY=https://registry.npmjs.org
COPY poker-plus/package*.json ./
RUN npm ci --registry=$NPM_REGISTRY
COPY poker-plus/ .
RUN npm run build && npm prune --omit=dev

# 运行阶段：一个 Node 进程同时提供网页和接口，数据库是 /data 里的 SQLite 文件
FROM node:22-slim
WORKDIR /app
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/server ./server
COPY --from=builder /app/src/utils/contentFilter.js ./src/utils/contentFilter.js
# 端口保持 80，和之前的部署设置一致
ENV NODE_ENV=production IN_DOCKER=1 DATA_DIR=/data PORT=80 TRUST_PROXY=1
# 不写 VOLUME：那样会自动建匿名卷，看起来挂载了，重新部署却会换新的
EXPOSE 80
CMD ["node", "--no-warnings", "server/index.ts"]
