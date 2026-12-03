#!/usr/bin/env bash
# Copyright (c) Microsoft Corporation.
# Licensed under the MIT license.

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

if [[ ! -d node_modules/@asyncapi/generator || ! -d node_modules/@asyncapi/html-template ]]; then
    echo "AsyncAPI dependencies are missing. Run 'npm ci' first." >&2
    exit 1
fi

node --input-type=module - "$@" <<'JS'
import Generator from '@asyncapi/generator';

const generator = new Generator('./node_modules/@asyncapi/html-template', 'static/asyncapi', {
    forceWrite: process.argv.includes('--force-write'),
});
await generator.generateFromFile('static/asyncapi.yaml');
JS

cp \
    node_modules/@asyncapi/react-component/browser/standalone/without-parser.js.LICENSE.txt \
    static/asyncapi/js/without-parser.js.LICENSE.txt
cp node_modules/@asyncapi/html-template/LICENSE static/asyncapi/LICENSE
cp node_modules/@asyncapi/html-template/NOTICE static/asyncapi/NOTICE

echo "AsyncAPI docs generated successfully"
