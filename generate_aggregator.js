const fs = require('fs');
const path = require('path');
const dir = './lib/controllers/product';
const files = fs.readdirSync(dir).filter(f => f.endsWith('Detector.ts'));

let imports = '';
let calls = '';

files.forEach(f => {
  const content = fs.readFileSync(path.join(dir, f), 'utf-8');
  const match = content.match(/export function (get[A-Za-z0-9_]+)\(/);
  if (match) {
    const funcName = match[1];
    const moduleName = f.replace('.ts', '');
    imports += `import { ${funcName} } from "./${moduleName}";\n`;
    const cleanName = funcName.replace('get', '').replace(/([A-Z])/g, ' $1').trim();
    calls += `    { name: "${cleanName}", value: ${funcName}(prod) },\n`;
  }
});

const fileContent = `// Auto-generated aggregator
${imports}
export function getAllDetectedFeatures(prod: Record<string, any>) {
  if (!prod) return [];
  const features = [
${calls}  ];
  return features.filter(f => f.value && f.value !== "0.00" && f.value !== "0" && f.value !== "None" && f.value !== "Standard" && f.value !== "General" && f.value !== "Unbranded" && f.value !== "0.0 (0 reviews)" && f.value !== "0.0 (0)" && f.value !== "Product" && f.value !== "Active");
}
`;

fs.writeFileSync(path.join(dir, 'productAggregator.ts'), fileContent);
console.log('Aggregator generated!');
