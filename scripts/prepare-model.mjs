// Copia o modelo Basic Pitch para public/ com os pesos em base64 (.txt),
// formato que qualquer hospedagem estática serve. Rode após atualizar o pacote:
//   node scripts/prepare-model.mjs
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const src = 'node_modules/@spotify/basic-pitch/model';
const dst = 'public/models/basic-pitch';
mkdirSync(dst, { recursive: true });
copyFileSync(`${src}/model.json`, `${dst}/model.json`);
copyFileSync('node_modules/@spotify/basic-pitch/LICENSE', `${dst}/LICENSE.txt`);
writeFileSync(`${dst}/weights.b64.txt`, readFileSync(`${src}/group1-shard1of1.bin`).toString('base64'));
console.log('Modelo preparado em', dst);
