import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pdfPath = path.resolve(__dirname, '../public/cifras/COLAS_CIFRAS.pptx.pdf');
const outputPath = path.resolve(__dirname, '../src/repertorio.json');

if (!fs.existsSync(pdfPath)) {
  console.error(`❌ Arquivo não encontrado em: ${pdfPath}`);
  process.exit(1);
}

try {
  // Executa o utilitário nativo do Linux para extrair texto preservando quebras de página (\f)
  const rawText = execSync(`pdftotext "${pdfPath}" -`, { encoding: 'utf-8' });

  // Cada página de slide é separada pelo caractere \x0C (form feed / \f)
  const pages = rawText.split('\x0C');
  const repertorio = [];

  pages.forEach((pageText, index) => {
    const lines = pageText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length > 0) {
      // Primeira linha com texto real é o título
      const titulo = lines[0];
      const pageNum = index + 1;
      const nomeImagem = `slide-${pageNum}.png`;

      repertorio.push({
        id: String(pageNum),
        slideIndex: pageNum,
        titulo: titulo,
        arquivo: `/cifras/slides/${nomeImagem}`,
        tags: titulo.toLowerCase()
      });
    }
  });

  const outputDir = path.dirname(outputPath);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, JSON.stringify(repertorio, null, 2), 'utf-8');
  console.log(`✅ Sucesso! ${repertorio.length} músicas extraídas para: ${outputPath}`);
} catch (err) {
  // Caso o sistema ainda não tenha o poppler-utils instalado
  if (err.message && err.message.includes('pdftotext: not found')) {
    console.error('⚠️ Utilitário pdftotext não encontrado. Instale rapidinho rodando: sudo apt install poppler-utils');
  } else {
    console.error('❌ Erro na extração:', err.message);
  }
}