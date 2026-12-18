#!/usr/bin/env bash
# exit on error
set -o errexit

pnpm install --frozen-lockfile
pnpm exec prisma generate
pnpm run build
pnpm exec prisma migrate deploy
