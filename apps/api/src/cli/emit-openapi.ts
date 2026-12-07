import { writeOpenApiDocument } from './openapi-document-writer.js';

const [outputPath] = process.argv.slice(2);
if (outputPath === undefined) {
  throw new Error('Usage: openapi:emit <output path>');
}

await writeOpenApiDocument(outputPath);
