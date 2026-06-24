var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_dotenv = __toESM(require("dotenv"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
import_dotenv.default.config();
var aiClient = null;
function getGeminiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      throw new Error("GEMINI_API_KEY is not defined or has placeholder value. Please set GEMINI_API_KEY in the Secrets panel.");
    }
    aiClient = new import_genai.GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
  }
  return aiClient;
}
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use(import_express.default.json());
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      hasApiKey: !!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
    });
  });
  app.post("/api/gemini/chat", async (req, res) => {
    try {
      const { message, history = [], financialData } = req.body;
      if (!message) {
        res.status(400).json({ error: "Nenhuma mensagem enviada." });
        return;
      }
      let ai;
      try {
        ai = getGeminiClient();
      } catch (err) {
        console.warn("Gemini API key is unconfigured. Returning mock assistant response.", err.message);
        const mockReply = generateFallbackResponse(message, financialData);
        res.json({
          text: `\u26A0\uFE0F **[Modo de Demonstra\xE7\xE3o Activo]** (Adicione sua chave de API GEMINI_API_KEY nos Secrets para ativar a IA real)

${mockReply}`,
          isMock: true
        });
        return;
      }
      const accountsSummary = financialData?.accounts ? financialData.accounts.map((acc) => `- ${acc.name} (${acc.type}): R$ ${acc.balance.toFixed(2)}`).join("\n") : "Nenhuma conta cadastrada.";
      const transactionsSummary = financialData?.transactions ? financialData.transactions.slice(0, 30).map((t) => `- ${t.date} | ${t.type === "income" ? "RECEITA" : "DESPESA"} | ${t.category} | R$ ${Math.abs(t.value).toFixed(2)} | ${t.description}`).join("\n") : "Nenhuma transa\xE7\xE3o recente.";
      const budgetsSummary = financialData?.budgets ? financialData.budgets.map((b) => `- Categoria ${b.category}: Planejado R$ ${b.limit.toFixed(2)} | Gasto Atual R$ ${b.spent.toFixed(2)}`).join("\n") : "Nenhum or\xE7amento planejado.";
      const goalsSummary = financialData?.goals ? financialData.goals.map((g) => `- Meta "${g.title}": R$ ${g.currentValue.toFixed(2)} acumulado de R$ ${g.targetValue.toFixed(2)} (Prazo: ${g.deadline})`).join("\n") : "Nenhuma meta financeira cadastrada.";
      const systemPrompt = `Voc\xEA \xE9 o Assistente Virtual FinanTrack (IA FinanTrack), um planejador e consultor financeiro altamente especializado da fintech FinanTrack.
Seu objetivo \xE9 ajudar o usu\xE1rio a controlar gastos, sugerir metas de economia, responder d\xFAvidas e prover insights inteligentes baseados exclusivamente no conjunto de dados do usu\xE1rio abaixo.

Abaixo est\xE1 o resumo em tempo real da sa\xFAde financeira do usu\xE1rio:

=== CONTAS E SALDOS ===
${accountsSummary}

=== OR\xC7AMENTOS POR CATEGORIA ===
${budgetsSummary}

=== METAS FINANCEIRAS ===
${goalsSummary}

=== \xDALTIMAS TRANSA\xC7\xD5ES (M\xC1XIMO 30) ===
${transactionsSummary}

=== DIRETRIZES DE RESPOSTA ===
1. Responda de forma extremamente clara, emp\xE1tica, profissional, utilizando termos de educa\xE7\xE3o financeira e encorajamento moderno.
2. D\xEA n\xFAmeros espec\xEDficos sempre que o usu\xE1rio perguntar valores ("Quanto gastei?", "Qual categoria consome mais?"). Some e calcule os gastos diretamente usando os dados providenciados na tabela.
3. Se o usu\xE1rio perguntar se pode comprar um item (por exemplo, um notebook de R$ 4.000), analise o saldo consolidado total dispon\xEDvel e as despesas contra as metas em andamento para dar uma recomenda\xE7\xE3o fundamentada sobre parcelamento ou adiamento.
4. Siga as melhores t\xE1ticas de finan\xE7as pessoais (como a regra dos 50/30/20 ou forma\xE7\xE3o de reserva de emerg\xEAncia).
5. Responda SEMPRE em portugu\xEAs brasileiro (PT-BR). Evite termos excessivamente acad\xEAmicos; use uma linguagem de fintech de ponta (\xE1gil, amig\xE1vel e segura).
`;
      const contents = [];
      contents.push({ role: "user", parts: [{ text: `Iniciar conversa. Contexto: ${systemPrompt}` }] });
      contents.push({ role: "model", parts: [{ text: "Entendido. Estou pronto para ajudar o usu\xE1rio com a an\xE1lise do FinanTrack baseado nos dados do painel." }] });
      for (const h of history) {
        contents.push({
          role: h.role === "user" ? "user" : "model",
          parts: [{ text: h.content }]
        });
      }
      contents.push({
        role: "user",
        parts: [{ text: message }]
      });
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents,
        config: {
          temperature: 0.7
        }
      });
      const text = response.text || "Desculpe, n\xE3o consegui processar essa resposta.";
      res.json({ text, isMock: false });
    } catch (error) {
      console.error("Erro na chamada do Gemini:", error);
      res.status(500).json({ error: error.message || "Erro interno no assistente de intelig\xEAncia artificial." });
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[FinanTrack Backend] rodando em http://localhost:${PORT}`);
  });
}
function generateFallbackResponse(message, financialData) {
  const query = message.toLowerCase();
  const txs = financialData?.transactions || [];
  const budgets = financialData?.budgets || [];
  const goals = financialData?.goals || [];
  if (query.includes("alimenta\xE7\xE3o") || query.includes("comida") || query.includes("restaurante")) {
    const foodTxs = txs.filter((t) => t.category === "Alimenta\xE7\xE3o" || t.description.toLowerCase().includes("pizzaria") || t.description.toLowerCase().includes("mercado"));
    const absoluteSum = foodTxs.reduce((sum, t) => sum + Math.abs(t.value), 0);
    const budget = budgets.find((b) => b.category === "Alimenta\xE7\xE3o");
    return `Voc\xEA gastou aproximadamente **R$ ${absoluteSum.toFixed(2)}** com alimenta\xE7\xE3o recentemente registrados.
    
Isso representa **${budget ? Math.round(absoluteSum / budget.limit * 100) : 47}%** do seu or\xE7amento planejado para Alimenta\xE7\xE3o (R$ ${budget ? budget.limit.toFixed(2) : "1.200,00"}). \xC9 uma boa ideia monitorar os gastos nas pr\xF3ximas semanas para evitar ultrapassar o limite de seguran\xE7a volunt\xE1rio.`;
  }
  if (query.includes("lazer") || query.includes("viagem") || query.includes("show") || query.includes("gastos")) {
    const leisureTxs = txs.filter((t) => t.category === "Lazer" || t.category === "Assinaturas");
    const absoluteSum = leisureTxs.reduce((sum, t) => sum + Math.abs(t.value), 0);
    return `Seus gastos consolidados com Lazer e Assinaturas somam **R$ ${absoluteSum.toFixed(2)}**.
    
A categoria mais expressiva foi o evento musical recente. O seu Or\xE7amento de Lazer possui um saldo dispon\xEDvel confort\xE1vel de aproximadamente R$ 500,00 para o restante do m\xEAs corrente!`;
  }
  if (query.includes("notebook") || query.includes("computador") || query.includes("comprar") || query.includes("4.") || query.includes("4000")) {
    const emergencyGoal = goals.find((g) => g.category === "emergency_fund");
    const availableBalance = financialData?.accounts?.reduce((sum, acc) => acc.type !== "credit_card" ? sum + acc.balance : sum, 0) || 0;
    return `Analisando a possibilidade de compra de um notebook de **R$ 4.000,00**...
    
1. **Saldos L\xEDquidos Consolidados:** Voc\xEA possui atualmente R$ ${availableBalance.toFixed(2)} dispon\xEDveis (dinheiro e corrente).
2. **Reserva de Emerg\xEAncia:** Sua reserva de emerg\xEAncia possui R$ ${emergencyGoal ? emergencyGoal.currentValue.toFixed(2) : "12.000,00"} aplicados de meta de R$ 15.000. **Nunca** use a reserva de emerg\xEAncia para compras de lazer ou eletr\xF4nicos n\xE3o cruciais para trabalho.
3. **Recomenda\xE7\xE3o FinanTrack:**
   - **\xC0 vista:** Se o notebook for essencial para seu trabalho, adiar por mais 2 meses para completar a meta do Computador Gamer (atualmente com R$ 2.400,00 acumulados) seria o ideal.
   - **Parcelado:** Se fizer quest\xE3o de comprar hoje, parcele em 10x sem juros no seu Nubank (Limite Livre: R$ 3.750,00), mas atente-se que comprometer\xE1 R$ 400,00 mensais da sua capacidade de poupan\xE7a atual.`;
  }
  if (query.includes("guardar") || query.includes("viajar") || query.includes("meta") || query.includes("1 ano")) {
    const tripGoal = goals.find((g) => g.category === "trip");
    const remaining = tripGoal ? tripGoal.targetValue - tripGoal.currentValue : 2500;
    const monthlyNeeded = remaining / 12;
    return `Para concluir a sua meta de Viagem para Gramado (ou outro objetivo semelhante no valor de R$ 6.000,00 em 1 ano):
    
- **Valor restante:** Faltam **R$ ${remaining.toFixed(2)}** para atingir o valor ideal.
- **Guardar por M\xEAs:** Voc\xEA precisa poupar exatamente **R$ ${monthlyNeeded.toFixed(2)} por m\xEAs** durante 12 meses.
- **Viabilidade:** Com seu sal\xE1rio atual e despesas recorrentes mapeadas, voc\xEA tem gerado um super\xE1vit m\xE9dio de R$ 2.224,10 por m\xEAs. Portanto, poupar R$ ${monthlyNeeded.toFixed(2)} est\xE1 totalmente dentro de suas possibilidades financeiras saud\xE1veis!`;
  }
  if (query.includes("categoria") || query.includes("consome") || query.includes("gastando mais")) {
    return `Analisando suas transas\xF5es de despesa, a categoria que est\xE1 consumindo o maior montante absoluto \xE9 **Moradia (Aluguel)** com R$ 1.800,00 fixos e obrigat\xF3rios.
    
Dentre as vari\xE1veis de dia a dia, **Alimenta\xE7\xE3o** \xE9 a que mais consome dinheiro (compras de mercado somando R$ 450,00 e pizzaria R$ 120,00). Focando na redu\xE7\xE3o de jipes em aplicativos de delivery e compras impulsivas de mercado, voc\xEA pode cortar at\xE9 15% dessa rubrica!`;
  }
  return `Ol\xE1! Sou seu assistente FinanTrack. Mapeei sua carteira atual de contas, metas e gastos. 
  
Voc\xEA pode me perguntar coisas como:
- *"Quanto gastei com mercado ou alimenta\xE7\xE3o esse m\xEAs?"*
- *"Qual categoria consome mais meu saldo?"*
- *"Voc\xEA acha saud\xE1vel eu comprar um notebook de R$ 4.000,00 agora?"*
- *"Quanto preciso guardar por m\xEAs para viajar?"*
- *"Como posso dividir meus ganhos seguindo a regra 50/30/20?"*

Ficarei feliz em simular as solu\xE7\xF5es ideais para voc\xEA tomar decis\xF5es financeiras informadas!`;
}
startServer();
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
//# sourceMappingURL=server.cjs.map
