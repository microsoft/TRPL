// Copyright (c) Microsoft Corporation.
// Licensed under the MIT license.

import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderTemplate, transpileFiles } from '@asyncapi/generator-react-sdk';
import { NewParser } from '@asyncapi/multi-parser';

const app = fileURLToPath(new URL('../', import.meta.url));
const source = join(app, 'static/asyncapi.yaml');
const output = join(app, 'static/asyncapi');
const template = join(app, 'node_modules/@asyncapi/html-template');
const templateFiles = join(template, 'template');
const originalAsyncAPI = await readFile(source, 'utf8');
const parser = NewParser(3, { includeSchemaParsers: true });
const { document, diagnostics } = await parser.parse(originalAsyncAPI, { source });
if (!document) {
    throw new Error(`Invalid AsyncAPI specification:\n${diagnostics.map(({ message }) => message).join('\n')}`);
}

// Recompile the template locally because its precompiled files reference the publisher's React path.
const compiled = await mkdtemp(join(template, '.lia-render-'));
try {
    await transpileFiles(templateFiles, compiled, { recursive: true });
    const data = { asyncapi: document, params: {}, originalAsyncAPI };
    const render = async (entry) => {
        const { content } = await renderTemplate(join(compiled, entry), data);
        if (typeof content !== 'string' || !content.length) {
            throw new Error(`AsyncAPI template did not render ${entry}`);
        }
        return content;
    };
    const html = await render('index.html.js');
    const script = await render('js/app.js.js');
    const assets = [
        ...['css/global.min.css', 'css/asyncapi.min.css', 'js/asyncapi-ui.min.js']
            .map((file) => [join(templateFiles, file), file]),
        ...['LICENSE', 'NOTICE'].map((file) => [join(template, file), file]),
        [join(app, 'node_modules/@asyncapi/react-component/browser/standalone/without-parser.js.LICENSE.txt'),
            'js/without-parser.js.LICENSE.txt'],
    ];
    await mkdir(join(output, 'js'), { recursive: true });
    await mkdir(join(output, 'css'), { recursive: true });
    await Promise.all([
        writeFile(join(output, 'index.html'), html),
        writeFile(join(output, 'js/app.js'), script),
        ...assets.map(([from, to]) => copyFile(from, join(output, to))),
    ]);
} finally {
    await rm(compiled, { recursive: true });
}

console.log('AsyncAPI docs generated successfully');
