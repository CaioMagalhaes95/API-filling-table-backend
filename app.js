const express = require("express");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const fs = require("fs");
const { parse } = require("csv-parse");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = 3000;
const uploadPath = path.join(__dirname, "uploads")

// 🔓 Libera CORS para permitir que o React acesse o backend
app.use(cors());

// 📂 Configura o Multer para salvar os arquivos na pasta "uploads"
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

// 🧠 Função para extrair texto de um PDF
async function extractTextFromPDF(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const pdfData = await pdfParse(dataBuffer);
  return pdfData.text; // Retorna todo o texto
}

// 🧠 Função para extrair dados de um CSV
async function extractDataFromCSV(filePath) {
  return new Promise((resolve, reject) => {
    const results = [];
    fs.createReadStream(filePath)
      .pipe(parse({ delimiter: ",", columns: true })) // columns: true transforma em objetos
      .on("data", (row) => results.push(row))
      .on("end", () => resolve(results))
      .on("error", (err) => reject(err));
  });
}

// 📥 Rota para receber os arquivos
app.post("/api/processar", upload.array("files"), async (req, res) => {
  try {
    const files = req.files;
    const extractedData = [];

    for (const file of files) {
      const ext = path.extname(file.originalname).toLowerCase();

      if (ext === ".pdf") {
        const text = await extractTextFromPDF(file.path);
        extractedData.push({
          fileName: file.originalname,
          type: "pdf",
          content: text,
        });
      } else if (ext === ".csv") {
        const data = await extractDataFromCSV(file.path);
        extractedData.push({
          fileName: file.originalname,
          type: "csv",
          content: data,
        });
      } else {
        extractedData.push({
          fileName: file.originalname,
          type: "unsupported",
          content: null,
        });
      }
      if(fs.existsSync(file.path)){
          fs.unlinkSync(file.path);
      }
      
    }

    // 📤 Retorna o JSON unificado
    res.json({ status: "ok", files: extractedData });

  } catch (err) {
    console.error("Erro ao processar arquivos:", err);
    res.status(500).json({ error: "Erro ao processar arquivos" });
  }
});

// 🚀 Inicia o servidor
app.listen(PORT, () => {
  console.log(`✅ Servidor rodando em http://localhost:${PORT}`);
});
